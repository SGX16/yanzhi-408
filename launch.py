"""Windows 双击启动。已有本地实例时只打开网页。"""

import json
import threading
import time
import webbrowser
from urllib.request import urlopen

URL = "http://127.0.0.1:8408"


def ready():
    try:
        with urlopen(URL + "/api/notes", timeout=1) as result:
            return "subjects" in json.load(result)
    except (OSError, ValueError):
        return False


def open_when_ready():
    for _ in range(60):
        if ready():
            webbrowser.open(URL)
            return
        time.sleep(0.25)


if __name__ == "__main__":
    if ready():
        webbrowser.open(URL)
    else:
        import uvicorn
        from app import app

        threading.Thread(target=open_when_ready, daemon=True).start()
        uvicorn.run(app, host="127.0.0.1", port=8408)
