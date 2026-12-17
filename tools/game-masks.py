"""Adds the positions the game itself shows to data/tactics.json.

When CM 01/02 loads a tactic it re-picks every player's position from his pitch
coordinates (Formation::set_slot_coordinate, 0x5b3560 in cm0102.exe 3.9.68), so the
position codes stored in a .tct file can be stale. This script runs that very
function of the original cm0102.exe in an x86 emulator for each tactic, exactly as
the game's loader does (slots 0..10, phase 0, zone 0,0), and stores the result:
  m1 = position of each slot, m2 = the position he moves to (the arrow on the screen).

Usage: python tools/game-masks.py <path to cm0102.exe 3.9.68> [data/tactics.json]
Requires: pip install pefile unicorn
"""
import base64, json, os, struct, sys
import pefile
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32
from unicorn.x86_const import UC_X86_REG_ESP, UC_X86_REG_ECX

SET_SLOT_COORDINATE = 0x5b3560
OBF = 0x075BCD15


class Game:
    def __init__(self, exe):
        pe = pefile.PE(exe)
        base = pe.OPTIONAL_HEADER.ImageBase
        if base != 0x400000 or pe.OPTIONAL_HEADER.SizeOfImage < 0x5b0000:
            raise SystemExit('not cm0102.exe 3.9.68')
        size = (pe.OPTIONAL_HEADER.SizeOfImage + 0xfff) & ~0xfff
        mu = Uc(UC_ARCH_X86, UC_MODE_32)
        mu.mem_map(base, size)
        mu.mem_write(base, pe.header)
        for s in pe.sections:
            d = s.get_data()
            mu.mem_write(base + s.VirtualAddress, d[:max(0, min(len(d), size - s.VirtualAddress))])
        if bytes(mu.mem_read(SET_SLOT_COORDINATE, 6)) != bytes.fromhex('81ec80020000'):
            raise SystemExit('unexpected code at 0x5b3560: not cm0102.exe 3.9.68')
        self.STK, self.OBJ, self.RET = 0x10000000, 0x20000000, 0x30000000
        mu.mem_map(self.STK, 0x100000); mu.mem_map(self.OBJ, 0x10000); mu.mem_map(self.RET, 0x1000)
        self.mu = mu

    def positions(self, data):
        v = struct.unpack_from('<I', data, 0)[0]
        if not (0x98EC54 <= v <= 0x98EC5E):
            v = (v - OBF) & 0xffffffff
        if not (0x98EC54 <= v <= 0x98EC5E):
            raise ValueError('not a tactic file')
        # file layout by version (Formation::load_from_disk 0x5b5d10)
        if v >= 0x98EC5C: o1, o3, o2 = 0x102, 0x118, 0x123
        elif v >= 0x98EC5A: o1, o3, o2 = 0x102, None, 0x118
        else: o1, o3, o2 = 0xFE, None, 0x114
        og = o2 + 0x16
        blk = bytearray(0x1900)
        blk[0x12d:0x12d + 22] = data[o1:o1 + 22]
        if o3: blk[0x143:0x143 + 11] = data[o3:o3 + 11]
        blk[0x14e:0x14e + 22] = data[o2:o2 + 22]
        blk[0x164:0x164 + 0x420] = data[og:og + 0x420]
        mu = self.mu
        mu.mem_write(self.OBJ, bytes(blk))
        for slot in range(11):
            coord = struct.unpack_from('<I', blk, 0x164 + slot * 96)[0]
            sp = self.STK + 0x80000
            mu.mem_write(sp, struct.pack('<IIIII', self.RET, slot, 0, 0, coord))
            mu.reg_write(UC_X86_REG_ESP, sp); mu.reg_write(UC_X86_REG_ECX, self.OBJ)
            mu.emu_start(SET_SLOT_COORDINATE, self.RET, count=2_000_000)
        blk = bytes(mu.mem_read(self.OBJ, 0x1900))
        return list(struct.unpack_from('<11H', blk, 0x12d)), list(struct.unpack_from('<11H', blk, 0x14e))


def main():
    exe = sys.argv[1]
    path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'data', 'tactics.json')
    g = Game(exe)
    d = json.load(open(path, encoding='utf-8'))
    for i, t in enumerate(d['tactics']):
        t['m1'], t['m2'] = g.positions(base64.b64decode(t['b']))
        if i % 500 == 0: print(i, '/', len(d['tactics']), flush=True)
    d['meta']['positions'] = 'cm0102.exe 3.9.68 Formation::set_slot_coordinate'
    json.dump(d, open(path, 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
    print('done', len(d['tactics']))


if __name__ == '__main__':
    main()
