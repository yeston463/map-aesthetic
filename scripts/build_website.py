"""Assemble the public Pages site, four live maps and the verified skill ZIP."""

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / '.tmp/preview/map-aesthetic'
LEAFLET = ROOT / 'node_modules/leaflet'


def copy_files(source, destination, *patterns):
    for pattern in patterns:
        for file in source.glob(pattern):
            target = destination / file.relative_to(source)
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(file, target)


def build():
    if not (LEAFLET / 'dist/leaflet.js').is_file():
        sys.exit('Run npm ci first to install Leaflet.')
    if SITE.exists():
        if (SITE / '.git').exists():
            sys.exit('Refusing to replace a Git worktree with build output.')
        shutil.rmtree(SITE)
    copy_files(ROOT / 'website', SITE, '*.html', '*.js', '*.css', 'assets/*')
    (SITE / '.nojekyll').touch()
    shutil.copyfile(ROOT / 'LICENSE', SITE / 'LICENSE.txt')
    copy_files(LEAFLET, SITE / 'vendor/leaflet', 'LICENSE', 'dist/leaflet.js',
               'dist/leaflet.css', 'dist/images/*.png')
    for demo in ('street-atlas-refined', 'cultural-atlas', 'street-atlas-scene', 'three-directions'):
        source, dest = ROOT / 'demo' / demo, SITE / 'demo' / demo
        copy_files(source, dest, '*.js', '*.css', 'styles/*.js', 'data/*.geojson',
                   'data/slots.json', 'tiles/**/*.png', 'scene-a/*.css')
        entry = 'scene-a/index.html' if demo == 'street-atlas-scene' else 'index.html'
        html = (source / entry).read_text(encoding='utf-8')
        # The local case server aliases these paths. Pages has no rewrite rules.
        prefix = {'cultural-atlas': '../three-directions/', 'street-atlas-scene': '../'}.get(demo, './')
        relative = '../../../' if entry.startswith('scene-a/') else '../../'
        html = html.replace(prefix + 'vendor/leaflet/', relative + 'vendor/leaflet/')
        (dest / entry).write_text(html, encoding='utf-8')

    archive = SITE / 'map-aesthetic.zip'
    subprocess.run([sys.executable, 'scripts/package_skill.py', '--output', archive], cwd=ROOT, check=True)
    # The verifier writes a local report relative to its own path. Keep the
    # existing project report and any local edits out of this build.
    with tempfile.TemporaryDirectory() as tmp:
        copy_files(ROOT, Path(tmp), 'scripts/verify_skill_package.py', 'package.json')
        subprocess.run([sys.executable, 'scripts/verify_skill_package.py', archive], cwd=tmp, check=True)
    print(f'Site built in {SITE}')


if __name__ == '__main__':
    build()
