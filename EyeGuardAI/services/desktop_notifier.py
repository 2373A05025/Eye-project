"""
EyeGuard AI — Native Windows 10/11 Toast Notification Service
Delivers system-level toast notifications over all desktop apps (VS Code, Chrome, Office, etc.)
"""

import sys
import os
import threading
import subprocess

# Cache toaster instance
_toaster = None

def get_toaster():
    global _toaster
    if _toaster is None:
        try:
            from windows_toasts import WindowsToaster
            _toaster = WindowsToaster("EyeGuard AI")
        except Exception as e:
            print("WindowsToaster initialization exception:", e)
            _toaster = False
    return _toaster if _toaster is not False else None


def send_desktop_toast(title: str, message: str, timeout_seconds: int = 5) -> bool:
    """
    Dispatches a native Windows 10/11 toast notification to the Windows Action Center.
    Falls back gracefully across multiple mechanisms.
    """
    # 1. Primary: windows_toasts (Native WinRT Desktop Toast API)
    toaster = get_toaster()
    if toaster is not None:
        try:
            from windows_toasts import Toast
            toast = Toast()
            toast.text_fields = [title, message]
            toaster.show_toast(toast)
            return True
        except Exception as err:
            print(f"[EyeGuard Toast] windows_toasts dispatch failed: {err}. Trying fallback...")

    # 2. Fallback: PowerShell WinRT Toast Notification
    try:
        clean_title = title.replace('"', '').replace("'", "")
        clean_msg = message.replace('"', '').replace("'", "")
        ps_cmd = (
            f"[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null; "
            f"$template = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02); "
            f"$xml = [xml]$template.GetXml(); "
            f"$xml.toast.visual.binding.text[0].InnerText = '{clean_title}'; "
            f"$xml.toast.visual.binding.text[1].InnerText = '{clean_msg}'; "
            f"$xmlDoc = New-Object Windows.Data.Xml.Dom.XmlDocument; "
            f"$xmlDoc.LoadXml($xml.OuterXml); "
            f"$toast = [Windows.UI.Notifications.ToastNotification]::new($xmlDoc); "
            f"[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('EyeGuard AI').Show($toast)"
        )
        subprocess.Popen(
            ['powershell', '-WindowStyle', 'Hidden', '-NoProfile', '-Command', ps_cmd],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL
        )
        return True
    except Exception as ps_err:
        print(f"[EyeGuard Toast] PowerShell toast failed: {ps_err}. Trying plyer fallback...")

    # 3. Fallback: Plyer
    try:
        from plyer import notification
        notification.notify(
            title=title,
            message=message,
            app_name='EyeGuard AI',
            timeout=timeout_seconds
        )
        return True
    except Exception as plyer_err:
        print(f"[EyeGuard Toast] Plyer notification failed: {plyer_err}")
        return False
