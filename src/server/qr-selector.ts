import { networkInterfaces } from "node:os";
// @ts-ignore - qrcode-terminal has no types
import qrcode from "qrcode-terminal";

interface AddressEntry {
  address: string;
  name: string;
}

function getEntries(port: number, isDev: boolean): AddressEntry[] {
  const entries: AddressEntry[] = [];
  const interfaces = networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] ?? []) {
      if (iface.family === "IPv4" && !iface.internal) {
        entries.push({ address: iface.address, name });
      }
    }
  }
  if (isDev) {
    entries.push({ address: "localhost", name: "localhost" });
  }
  return entries;
}

function generateQR(url: string): Promise<string> {
  return new Promise((resolve) => {
    qrcode.generate(url, { small: true }, (code: string) => {
      resolve(code);
    });
  });
}

export function printStartup(
  port: number,
  token: string,
  isDev: boolean,
): void {
  const entries = getEntries(port, isDev);

  if (entries.length === 0) {
    console.log("");
    console.log("  Shoji - tmux Web UI");
    console.log("  ────────────────────────────────");
    console.log(`  http://localhost:${port}`);
    console.log("");
    return;
  }

  const makeURL = (e: AddressEntry) =>
    `http://${e.address}:${port}?token=${token}`;

  let selected = 0;
  let totalLines = 0;

  async function render(initial: boolean): Promise<void> {
    const url = makeURL(entries[selected]);
    const qrCode = await generateQR(url);
    const qrLines = qrCode.split("\n").filter((l: string) => l.length > 0);

    const lines: string[] = [];
    lines.push("");
    lines.push("  Shoji - tmux Web UI");
    lines.push("  ────────────────────────────────");
    lines.push("");
    lines.push("  Scan QR code to connect:");

    for (const line of qrLines) {
      lines.push("  " + line);
    }

    lines.push("");
    lines.push(`  URL: ${url}`);
    lines.push("");

    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const label =
        e.name === "localhost" ? "localhost" : `${e.address} (${e.name})`;
      if (i === selected) {
        lines.push(`  \x1b[36m> ${i + 1}. ${label}\x1b[0m`);
      } else {
        lines.push(`  \x1b[2m  ${i + 1}. ${label}\x1b[0m`);
      }
    }

    if (entries.length > 1) {
      lines.push("");
      lines.push(
        "  Press ↑↓ or 1-" +
          entries.length +
          " to switch address, q to dismiss",
      );
    }

    lines.push("");

    // Erase previous block
    if (!initial && totalLines > 0) {
      process.stdout.write(`\x1b[${totalLines}A\x1b[0J`);
    }

    process.stdout.write(lines.join("\n") + "\n");
    totalLines = lines.length;
  }

  render(true);

  if (entries.length > 1 && process.stdin.isTTY) {
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on("data", (data: Buffer) => {
      const key = data.toString();

      const num = parseInt(key, 10);
      if (num >= 1 && num <= entries.length) {
        selected = num - 1;
        render(false);
        return;
      }

      if (key === "\x1b[A" || key === "k") {
        selected = (selected - 1 + entries.length) % entries.length;
        render(false);
        return;
      }

      if (key === "\x1b[B" || key === "j") {
        selected = (selected + 1) % entries.length;
        render(false);
        return;
      }

      if (key === "q" || key === "\x03") {
        process.stdin.setRawMode(false);
        process.stdin.unref();
        return;
      }
    });
    process.stdin.unref();
  }
}
