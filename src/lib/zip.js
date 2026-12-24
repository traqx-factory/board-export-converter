// A small ZIP writer. An .xlsx file is a ZIP of XML files, so this is all we need
// and no outside library has to be trusted with your board.
(() => {
  const W = (globalThis.WBE ??= {});

  const TABLE = new Uint32Array(256).map((_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });

  W.crc32 = (bytes) => {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };

  async function deflate(bytes) {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  // files: [{ name, text }] -> Blob
  W.zip = async (files, type) => {
    const enc = new TextEncoder();
    const parts = [];
    const directory = [];
    let offset = 0;
    for (const file of files) {
      const name = enc.encode(file.name);
      const raw = enc.encode(file.text);
      const packed = await deflate(raw);
      const head = new DataView(new ArrayBuffer(26));
      head.setUint16(0, 20, true); // version needed
      head.setUint16(2, 0x0800, true); // UTF-8 names
      head.setUint16(4, 8, true); // deflate
      head.setUint16(6, 0, true); // time
      head.setUint16(8, 0x21, true); // date: 1 January 1980
      head.setUint32(10, W.crc32(raw), true);
      head.setUint32(14, packed.length, true);
      head.setUint32(18, raw.length, true);
      head.setUint16(22, name.length, true);
      head.setUint16(24, 0, true);
      const common = new Uint8Array(head.buffer);
      parts.push(new Uint8Array([0x50, 0x4b, 3, 4]), common, name, packed);

      const tail = new DataView(new ArrayBuffer(14));
      tail.setUint32(10, offset, true);
      directory.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), common, new Uint8Array(tail.buffer), name);
      offset += 4 + 26 + name.length + packed.length;
    }
    const size = directory.reduce((n, p) => n + p.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, size, true);
    end.setUint32(16, offset, true);
    return new Blob([...parts, ...directory, new Uint8Array(end.buffer)], { type });
  };
})();
