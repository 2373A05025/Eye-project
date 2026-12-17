"""
EyeGuard AI — Desktop Application Launcher & System Tray Controller
Standalone Windows Desktop Application powered by PyWebView, Flask & Pystray system tray.
"""

import os
import sys
import time
import socket
import threading
import webview

# Add EyeGuardAI package directory to sys.path
PROJECT_ROOT = os.path.abspath(os.path.dirname(__file__))
EYEGUARDAI_DIR = os.path.join(PROJECT_ROOT, 'EyeGuardAI')
if EYEGUARDAI_DIR not in sys.path:
    sys.path.insert(0, EYEGUARDAI_DIR)

if hasattr(sys, '_MEIPASS'):
    meipass_eyeguard = os.path.join(sys._MEIPASS, 'EyeGuardAI')
    if meipass_eyeguard not in sys.path:
        sys.path.insert(0, meipass_eyeguard)

# Import Flask app instance
from EyeGuardAI.app import app

from EyeGuardAI.services.background_monitor import background_monitor

def is_port_in_use(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        return s.connect_ex(('127.0.0.1', port)) == 0

def run_flask_server(host, port):
    import logging
    log = logging.getLogger('werkzeug')
    log.setLevel(logging.ERROR)
    app.run(host=host, port=port, threaded=True, use_reloader=False)

def create_system_tray(window):
    """
    Creates Windows System Tray icon with menu controls via Pystray
    """
    try:
        import pystray
        from PIL import Image, ImageDraw
    except ImportError:
        print("Pystray or PIL not available. System tray disabled.")
        return

    # Generate EyeGuard AI 64x64 PNG tray icon
    image = Image.new('RGBA', (64, 64), color=(0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    # Circle base
    draw.ellipse((4, 4, 60, 60), fill='#0d9488', outline='#10b981', width=3)
    # Eye shape
    draw.ellipse((14, 22, 50, 42), fill='#ffffff')
    draw.ellipse((26, 26, 38, 38), fill='#0f172a')
    draw.ellipse((30, 28, 34, 32), fill='#ffffff')

    def action_open(icon, item):
        try:
            window.show()
            window.restore()
        except Exception:
            pass

    def action_pause(icon, item):
        background_monitor.pause()
        try:
            window.evaluate_js("window.dispatchEvent(new CustomEvent('eyeguard-tray-command', { detail: { action: 'pause' } }))")
        except Exception:
            pass

    def action_resume(icon, item):
        background_monitor.resume()
        try:
            window.evaluate_js("window.dispatchEvent(new CustomEvent('eyeguard-tray-command', { detail: { action: 'resume' } }))")
        except Exception:
            pass

    def action_stop(icon, item):
        background_monitor.stop()
        try:
            window.evaluate_js("window.dispatchEvent(new CustomEvent('eyeguard-tray-command', { detail: { action: 'stop' } }))")
        except Exception:
            pass

    def action_stats(icon, item):
        try:
            window.show()
            window.restore()
            window.evaluate_js("window.dispatchEvent(new CustomEvent('eyeguard-tray-command', { detail: { action: 'view-stats' } }))")
        except Exception:
            pass

    def action_settings(icon, item):
        try:
            window.show()
            window.restore()
            window.evaluate_js("window.dispatchEvent(new CustomEvent('eyeguard-tray-command', { detail: { action: 'settings' } }))")
        except Exception:
            pass

    def action_signout(icon, item):
        background_monitor.sign_out()
        try:
            window.show()
            window.restore()
            window.evaluate_js("window.dispatchEvent(new CustomEvent('eyeguard-tray-command', { detail: { action: 'sign-out' } }))")
        except Exception:
            pass

    def action_exit(icon, item):
        try:
            background_monitor.stop()
            window.evaluate_js("window.dispatchEvent(new CustomEvent('eyeguard-tray-command', { detail: { action: 'exit' } }))")
        except Exception:
            pass
        icon.stop()
        os._exit(0)

    menu = pystray.Menu(
        pystray.MenuItem("Open EyeGuard", action_open, default=True),
        pystray.Menu.SEPARATOR,
        pystray.MenuItem("Pause Monitoring", action_pause),
        pystray.MenuItem("Resume Monitoring", action_resume),
        pystray.MenuItem("Stop Monitoring", action_stop),
        pystray.Menu.SEPARATOR,
        pystray.MenuItem("Today's Statistics", action_stats),
        pystray.MenuItem("Settings", action_settings),
        pystray.MenuItem("Sign Out", action_signout),
        pystray.Menu.SEPARATOR,
        pystray.MenuItem("Exit", action_exit),
    )

    tray_icon = pystray.Icon("EyeGuardAI", image, title="EyeGuard AI — Smart Digital Eye Care Assistant", menu=menu)
    tray_icon.run()

def on_window_closed():
    """Clean exit on closing desktop window."""
    print("EyeGuard AI Desktop Application shutting down cleanly...")
    os._exit(0)

def main():
    host = '127.0.0.1'
    port = 5000

    # Start Flask server thread if not already running on port 5000
    if not is_port_in_use(port):
        server_thread = threading.Thread(target=run_flask_server, args=(host, port), daemon=True)
        server_thread.start()
        time.sleep(1.2) # Allow Flask server time to bind and initialize

    target_url = f'http://{host}:{port}/'

    # Create PyWebView native Windows desktop window
    window = webview.create_window(
        title='EyeGuard AI — Smart Digital Eye Care Assistant',
        url=target_url,
        width=1280,
        height=850,
        min_size=(900, 600),
        resizable=True,
        confirm_close=False,
        background_color='#020617'
    )

    window.events.closed += on_window_closed

    # Start system tray icon in separate daemon thread
    tray_thread = threading.Thread(target=create_system_tray, args=(window,), daemon=True)
    tray_thread.start()

    # Start desktop UI loop
    webview.start(debug=False)

if __name__ == '__main__':
    main()
