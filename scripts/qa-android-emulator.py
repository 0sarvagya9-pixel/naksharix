"""Exercise Naksharix through Android's accessibility tree on an isolated emulator."""
import argparse
import hashlib
import json
import os
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path

PACKAGE = "com.naksharix.app"
DATE = "1992-02-29"


def adb(*args):
    return subprocess.check_output(["adb", "-e", *args], timeout=25)


def shell(*args):
    return adb("shell", *args).decode().strip()


def nodes_for(tree, label):
    return [n for n in tree.iter("node") if n.get("package") == PACKAGE
            and label in (n.get("text"), n.get("content-desc"))]


def center(node):
    match = re.fullmatch(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", node.get("bounds", ""))
    if match:
        x1, y1, x2, y2 = map(int, match.groups())
        if x2 > x1 and y2 > y1:
            return (x1 + x2) // 2, (y1 + y2) // 2
    raise ValueError("No visible bounds for UI node")


def inspect_tree():
    shell("uiautomator", "dump", "/data/local/tmp/naksharix-window.xml")
    return ET.fromstring(adb("exec-out", "cat", "/data/local/tmp/naksharix-window.xml"))


def wait_node(label, scroll=False):
    end = time.monotonic() + 45
    while time.monotonic() < end:
        try:
            tree = inspect_tree()
            for node in nodes_for(tree, label):
                center(node)
                return tree, node
            if scroll:
                shell("input", "swipe", "540", "1510", "540", "750", "350")
        except (subprocess.CalledProcessError, ET.ParseError, ValueError):
            pass
        time.sleep(0.5)
    raise RuntimeError(f"Android UI did not expose {label!r}")


def tap(label, scroll=False):
    _, node = wait_node(label, scroll)
    x, y = center(node)
    shell("input", "tap", str(x), str(y))


def paired_value(tree, label, value):
    for title in nodes_for(tree, label):
        tx, ty = center(title)
        for number in nodes_for(tree, value):
            nx, ny = center(number)
            if abs(nx - tx) < 120 and 0 < ny - ty < 270:
                return True
    return False


def run(apk, out):
    out.mkdir(parents=True, exist_ok=True)
    receipt = {"status": "RUNNING", "sourceCommit": os.environ.get("GITHUB_SHA"),
               "apkSha256": hashlib.sha256(apk.read_bytes()).hexdigest(), "fixtureBirthDate": DATE,
               "scope": "Android emulator, local device preference and offline calculation", "observations": []}

    def checkpoint(name, tree=None):
        receipt["observations"].append(name)
        if tree is not None:
            ET.ElementTree(tree).write(out / (name + ".xml"), encoding="utf-8")
            (out / (name + ".png")).write_bytes(adb("exec-out", "screencap", "-p"))
        (out / "result.json").write_text(json.dumps(receipt, ensure_ascii=False, indent=2) + "\n")

    try:
        assert shell("getprop", "ro.kernel.qemu") == "1" or shell("getprop", "ro.boot.qemu") == "1"
        receipt["androidApi"] = shell("getprop", "ro.build.version.sdk")
        receipt["deviceFingerprint"] = shell("getprop", "ro.build.fingerprint")
        shell("cmd", "connectivity", "airplane-mode", "enable")
        shell("svc", "wifi", "disable")
        shell("svc", "data", "disable")
        assert shell("settings", "get", "global", "airplane_mode_on") == "1"
        assert "disabled" in shell("cmd", "wifi", "status").lower()
        checkpoint("network-disabled")
        assert "Success" in adb("install", "-r", str(apk)).decode()
        assert shell("pm", "clear", PACKAGE) == "Success"
        component = shell("cmd", "package", "resolve-activity", "--brief", PACKAGE).splitlines()[-1]
        assert component.startswith(PACKAGE + "/")
        shell("am", "start", "-W", "-n", component)
        tree, _ = wait_node("Home")
        checkpoint("english-first-launch", tree)
        tap("हिन्दी")
        tree, _ = wait_node("मुखपृष्ठ")
        checkpoint("selected-hindi", tree)

        prior_pid = int(shell("pidof", PACKAGE))
        shell("am", "force-stop", PACKAGE)
        assert subprocess.run(["adb", "-e", "shell", "pidof", PACKAGE], capture_output=True).returncode != 0
        shell("am", "start", "-W", "-n", component)
        tree, _ = wait_node("मुखपृष्ठ")
        assert int(shell("pidof", PACKAGE)) != prior_pid
        checkpoint("hindi-after-process-restart", tree)

        tap("अंक ज्योतिष", scroll=True)
        wait_node("अंक ज्योतिष की गणना")
        tap("जन्मतिथि, वर्ष माह दिन")
        shell("input", "text", DATE)
        if "mInputShown=true" in shell("dumpsys", "input_method"):
            shell("input", "keyevent", "KEYCODE_BACK")
        tree, _ = wait_node("मूलांक", scroll=True)
        assert paired_value(tree, "मूलांक", "2"), "Wrong or missing birth number for fixture"
        assert paired_value(tree, "भाग्यांक", "7"), "Wrong or missing life-path digit for fixture"
        checkpoint("offline-hindi-numerology", tree)
        receipt["status"] = "PASS"
        checkpoint("completed")
    except Exception:
        receipt["status"] = "FAIL"
        checkpoint("failure")
        try:
            checkpoint("failure-screen", inspect_tree())
        except Exception:
            pass
        raise


def self_test():
    tree = ET.fromstring(f'<hierarchy><node package="{PACKAGE}" text="मूलांक" bounds="[20,100][220,150]"/><node package="{PACKAGE}" text="2" bounds="[70,160][170,235]"/><node package="{PACKAGE}" text="7" bounds="[400,160][500,235]"/><node package="android" text="मूलांक" bounds="[0,0][100,100]"/></hierarchy>')
    assert len(nodes_for(tree, "मूलांक")) == 1
    assert paired_value(tree, "मूलांक", "2") and not paired_value(tree, "मूलांक", "7")
    print("Accessibility selector and result pairing fixtures passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--apk", type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        self_test()
    elif args.apk and args.out:
        run(args.apk, args.out)
    else:
        parser.error("--apk and --out are required")
