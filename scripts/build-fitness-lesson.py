#!/usr/bin/env python3
"""Build self-hosted lessons from reviewed catalog poses and caption text.

Requires Pillow, macOS say/Samantha and FFmpeg to build. --check uses only
Python and Node. Unchanged assets are reused; no network requests are made.
"""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
PROFILE = 'Samantha-155-mp3-96k-v1'
IMAGE_PROFILE = 'inset2-640x800-jpeg92-v1'
MODULE = ROOT / 'assets/js/fitness/lesson-media.mjs'


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def content_hash(text):
    return hashlib.sha256(text.encode()).hexdigest()


def read_module(name, export):
    script = f"import {{{export}}} from './assets/js/fitness/{name}.mjs'; console.log(JSON.stringify({export}));"
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script], cwd=ROOT, text=True))


def valid_file(item, key):
    path = ROOT / item.get(key, '')
    return path.is_file() and digest(path) == item.get(key + 'Sha256')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--exercise', help='Build/check only this exercise ID')
    parser.add_argument('--check', action='store_true', help='Verify content and media hashes without rebuilding')
    args = parser.parse_args()
    lessons = read_module('lessons', 'lessons')
    media = read_module('lesson-media', 'lessonMedia') if MODULE.exists() else {}
    if args.exercise:
        if args.exercise not in lessons:
            parser.error(f'Unknown exercise: {args.exercise}')
        lessons = {args.exercise: lessons[args.exercise]}
    if args.check:
        errors = []
        for exercise_id, lesson in lessons.items():
            entries = media.get(exercise_id, [])
            if len(entries) != len(lesson['stages']):
                errors.append(f'{exercise_id}: incomplete media')
                continue
            source_hash = digest(ROOT / lesson['source'])
            for index, (stage, item) in enumerate(zip(lesson['stages'], entries)):
                if (item.get('textSha256') != content_hash(stage['text'])
                        or item.get('sourceSha256') != source_hash
                        or item.get('frame') != stage.get('frame', index)
                        or item.get('layout') != [lesson['columns'], lesson['rows']]
                        or item.get('voiceProfile') != PROFILE
                        or item.get('imageProfile') != IMAGE_PROFILE
                        or not all(valid_file(item, key) for key in ('image', 'audio'))):
                    errors.append(f'{exercise_id}, stage {index + 1}: stale or missing asset')
        if errors:
            raise SystemExit('\n'.join(errors))
        print(f'Validated {len(lessons)} lessons and their image/audio hashes.')
        return

    from PIL import Image
    for binary in ('say', 'ffmpeg', 'ffprobe'):
        if not shutil.which(binary):
            raise SystemExit(f'Missing build dependency: {binary}')
    rebuilt_audio = 0
    for exercise_id, lesson in lessons.items():
        folder = ROOT / 'assets/media/fitness/lessons' / exercise_id
        folder.mkdir(parents=True, exist_ok=True)
        source = ROOT / lesson['source']
        source_hash = digest(source)
        previous = media.get(exercise_id, [])
        result = []
        with Image.open(source) as sheet, tempfile.TemporaryDirectory(prefix='fitness-lesson-') as temporary:
            sheet = sheet.convert('RGB')
            cols, rows = lesson['columns'], lesson['rows']
            width, height = sheet.width / cols, sheet.height / rows
            for index, stage in enumerate(lesson['stages']):
                frame = stage.get('frame', index)
                if not 0 <= frame < cols * rows:
                    raise ValueError(f'{exercise_id}: invalid source frame {frame}')
                # Preserve pilot URLs. All other lessons share one JPEG per source pose.
                image_name = f'step-{index + 1:02d}.jpg' if exercise_id == 'reverse-lunge' else f'pose-{frame + 1:02d}.jpg'
                image = folder / image_name
                audio = folder / f'step-{index + 1:02d}.mp3'
                old = previous[index] if index < len(previous) else {}
                if not (old.get('sourceSha256') == source_hash and old.get('frame') == frame
                        and old.get('layout') == [cols, rows]
                        and old.get('imageProfile') == IMAGE_PROFILE and valid_file(old, 'image')):
                    col, row = frame % cols, frame // cols
                    crop = sheet.crop((round(col * width) + 2, round(row * height) + 2,
                                       round((col + 1) * width) - 2, round((row + 1) * height) - 2))
                    crop.thumbnail((640, 800), Image.Resampling.LANCZOS)
                    crop.save(image, quality=92, optimize=True)
                with Image.open(image) as cropped:
                    image_width, image_height = cropped.size
                text_hash = content_hash(stage['text'])
                if not (old.get('textSha256') == text_hash and old.get('voiceProfile') == PROFILE and valid_file(old, 'audio')):
                    speech = Path(temporary) / 'speech.aiff'
                    subprocess.run(['say', '-v', 'Samantha', '-r', '155', '-o', str(speech), stage['text']], check=True)
                    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(speech), '-codec:a', 'libmp3lame', '-b:a', '96k', str(audio)], check=True)
                    rebuilt_audio += 1
                duration = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(audio)], text=True))
                result.append({
                    'image': str(image.relative_to(ROOT)), 'audio': str(audio.relative_to(ROOT)),
                    'width': image_width, 'height': image_height, 'durationMs': round(duration * 1000),
                    'frame': frame, 'layout': [cols, rows], 'textSha256': text_hash, 'sourceSha256': source_hash,
                    'imageSha256': digest(image), 'audioSha256': digest(audio),
                    'voiceProfile': PROFILE, 'imageProfile': IMAGE_PROFILE,
                })
        media[exercise_id] = result
        print(f'{exercise_id}: {len(result)} stages ready', flush=True)
    MODULE.write_text('/** Generated by scripts/build-fitness-lesson.py. */\nexport const lessonMedia = ' + json.dumps(media, indent=2) + ';\n')
    print(f'Built {len(lessons)} lessons; synthesized {rebuilt_audio} clips. Existing GIFs and sources preserved.')


if __name__ == '__main__':
    main()
