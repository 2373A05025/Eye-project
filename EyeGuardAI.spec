# -*- mode: python ; coding: utf-8 -*-

import os
import sys
from PyInstaller.utils.hooks import collect_data_files, collect_submodules

block_cipher = None

# Datas to bundle into executable
datas = [
    ('dist', 'dist'),
    ('EyeGuardAI/database/schema.sql', 'EyeGuardAI/database'),
    ('EyeGuardAI/database/eyeguard.db', 'EyeGuardAI/database'),
    ('EyeGuardAI/static', 'EyeGuardAI/static'),
    ('EyeGuardAI/models', 'EyeGuardAI/models'),
]

# Hidden imports required by PyWebView, Flask, OpenCV, MediaPipe
hiddenimports = [
    'webview',
    'webview.platforms.winforms',
    'webview.platforms.edgechromium',
    'flask',
    'flask_cors',
    'werkzeug',
    'jwt',
    'sqlite3',
    'cv2',
    'mediapipe',
    'camera.face_mesh_provider',
    'camera.distance_detection',
    'camera.blink_detection',
    'services.desktop_notifier',
    'services.audio_service',
    'services.background_monitor',
    'services.eye_comfort_risk',
    'database.db_manager',
    'pystray',
    'PIL',
    'windows_toasts',
]
hiddenimports += collect_submodules('mediapipe')
hiddenimports += collect_submodules('clr_loader')

a = Analysis(
    ['desktop_app.py'],
    pathex=['EyeGuardAI'],
    binaries=[],
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.zipfiles,
    a.datas,
    [],
    name='EyeGuardAI',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon=None,
)
