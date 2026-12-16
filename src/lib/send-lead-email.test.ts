import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:net";
import { sendLeadEmail } from "./send-lead-email";

/**
 * Minimal fake SMTP server (plain, no auth check) — only records the MAIL FROM line,
 * to prove sendLeadEmail's envelope-sender derivation end to end (env vars -> client.ts).
 */
function startFakeSmtpServer() {
  let mailFrom: string | undefined;

  const server: Server = createServer((socket) => {
    socket.setEncoding("utf8");
    socket.write("220 fake.smtp ready\r\n");

    let buffer = "";
    let inData = false;
    socket.on("data", (chunk: string) => {
      buffer += chunk;
      let nl: number;
      while ((nl = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, nl).replace(/\r$/, "");
        buffer = buffer.slice(nl + 1);

        if (inData) {
          if (line === ".") {
            inData = false;
            socket.write("250 Queued\r\n");
          }
          continue;
        }

        if (/^EHLO/i.test(line)) socket.write("250-fake.smtp greets you\r\n250 AUTH PLAIN\r\n");
        else if (/^AUTH PLAIN /i.test(line)) socket.write("235 Authenticated\r\n");
        else if (/^MAIL FROM:/i.test(line)) { mailFrom = line; socket.write("250 OK\r\n"); }
        else if (/^RCPT TO:/i.test(line)) socket.write("250 OK\r\n");
        else if (/^DATA/i.test(line)) { inData = true; socket.write("354 Go ahead\r\n"); }
        else if (/^QUIT/i.test(line)) { socket.write("221 Bye\r\n"); socket.end(); }
        else socket.write("500 unrecognized\r\n");
      }
    });
  });

  return {
    getMailFrom: () => mailFrom,
    listen: () =>
      new Promise<number>((resolve) => {
        server.listen(0, "127.0.0.1", () => {
          const addr = server.address();
          resolve(typeof addr === "object" && addr ? addr.port : 0);
        });
      }),
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/** Sets env vars for the duration of `fn`, restoring the previous values (or absence) after. */
async function withEnv(vars: Record<string, string | undefined>, fn: () => Promise<void>) {
  const saved: Record<string, string | undefined> = {};
  for (const key of Object.keys(vars)) saved[key] = process.env[key];
  for (const [key, value] of Object.entries(vars)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    await fn();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("sendLeadEmail uses SMTP_FROM (not SMTP_USER) as the envelope sender — e.g. Resend's API-key username", async () => {
  const fake = startFakeSmtpServer();
  const port = await fake.listen();
  try {
    await withEnv(
      {
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: String(port),
        SMTP_SECURE: "none",
        SMTP_USER: "resend",
        SMTP_PASS: "re_test_key",
        SMTP_FROM: "geral@rsfbrokers.pt",
        LEAD_EMAIL_TO: "rsf.brokers@gmail.com",
      },
      async () => {
        const result = await sendLeadEmail({ subject: "Teste", text: "corpo" });
        assert.equal(result.ok, true);
      }
    );
    assert.equal(fake.getMailFrom(), "MAIL FROM:<geral@rsfbrokers.pt>");
  } finally {
    await fake.close();
  }
});

test("sendLeadEmail still works when SMTP_USER is itself the email (old case)", async () => {
  const fake = startFakeSmtpServer();
  const port = await fake.listen();
  try {
    await withEnv(
      {
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: String(port),
        SMTP_SECURE: "none",
        SMTP_USER: "leads@rsfbrokers.pt",
        SMTP_PASS: "s3cret",
        SMTP_FROM: undefined,
        LEAD_EMAIL_TO: "rsf.brokers@gmail.com",
      },
      async () => {
        const result = await sendLeadEmail({ subject: "Teste", text: "corpo" });
        assert.equal(result.ok, true);
      }
    );
    assert.equal(fake.getMailFrom(), "MAIL FROM:<leads@rsfbrokers.pt>");
  } finally {
    await fake.close();
  }
});
