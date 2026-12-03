"""Round-trip report email fixtures over loopback SMTP and decode the received MIME."""
from email import policy
from email.message import EmailMessage
from email.parser import BytesParser
import json
import smtplib
import socketserver
import sys
import threading


class Inbox(socketserver.StreamRequestHandler):
    def reply(self, status):
        self.wfile.write(status + b"\r\n")
        self.wfile.flush()

    def handle(self):
        self.request.settimeout(20)
        self.reply(b"220 local fixture")
        while line := self.rfile.readline():
            command = line.split(maxsplit=1)[0].upper()
            if command == b"DATA":
                self.reply(b"354 send message")
                lines = []
                while (part := self.rfile.readline()) not in (b".\r\n", b""):
                    lines.append(part[1:] if part.startswith(b"..") else part)
                self.server.messages.append(BytesParser(policy=policy.default).parsebytes(b"".join(lines)))
                self.reply(b"250 stored")
            elif command == b"QUIT":
                self.reply(b"221 closing")
                return
            elif command in (b"EHLO", b"HELO", b"MAIL", b"RSET") or line.lower().strip() == b"rcpt to:<inbox@example.invalid>":
                self.reply(b"250 local")
            else:
                self.reply(b"550 denied")


def verify(messages):
    with socketserver.TCPServer(("127.0.0.1", 0), Inbox) as inbox:
        inbox.messages = []
        worker = threading.Thread(target=inbox.serve_forever, daemon=True)
        worker.start()
        try:
            with smtplib.SMTP(*inbox.server_address, timeout=20) as client:
                for source in messages:
                    mail = EmailMessage()
                    mail["From"] = "sender@example.invalid"
                    mail["To"] = "inbox@example.invalid"
                    mail["Subject"] = source["subject"]
                    mail.set_content(source["text"], charset="utf-8", cte="base64")
                    mail.add_alternative(source["html"], subtype="html", charset="utf-8", cte="base64")
                    client.send_message(mail)
        finally:
            inbox.shutdown()
            worker.join()
    assert len(inbox.messages) == len(messages)
    for source, received in zip(messages, inbox.messages):
        assert str(received["Subject"]) == source["subject"]
        for kind, expected in [("plain", source["text"]), ("html", source["html"])]:
            actual = received.get_body((kind,)).get_content().replace("\r\n", "\n")
            assert actual == expected + "\n", (kind, "MIME content changed")
    return len(inbox.messages)


if __name__ == "__main__":
    print(verify(json.load(sys.stdin)))
