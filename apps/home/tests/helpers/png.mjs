const SIGNATURE = Buffer.from('89504e470d0a1a0a', 'hex');
/** What a PNG file's first bytes say about it: whether it opens with the PNG signature and its header chunk, and the width and height that chunk declares. @param {Buffer} bytes */
export const pngHeader = bytes => ({
  png: bytes.subarray(0, 8).equals(SIGNATURE) && bytes.toString('latin1', 12, 16) === 'IHDR',
  width: bytes.readUInt32BE(16),
  height: bytes.readUInt32BE(20),
});
