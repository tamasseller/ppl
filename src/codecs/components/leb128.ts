/**
 * codecs — LEB128 helper procedures (docs/codec-extension.md §8.3), and the
 * list count prefix built on them.
 */

import type { IrFragment, Procedure } from "mog-core"
import { ir, declareProc, defineProc } from "mog-core"

/** `leb128_encode(value)`: any u32 through `i0`. */
export const leb128Encode: Procedure = declareProc(["value"])
defineProc(leb128Encode, ir`
    u32 first = 1;
    u32 byte = 0;
    while ((value != 0) | first)
    {
        first = 0;
        byte = value & 0x7F;
        value = value >> 7;
        if (value != 0) { byte = byte | 0x80; }
        write(0, 1, byte);
    }
    return;
`)

/** `leb128_decode()`: a u32 through `i0`; traps with 0 on anything wider. */
export const leb128Decode: Procedure = declareProc([])
defineProc(leb128Decode, ir`
    u32 value = 0;
    u32 shift = 0;
    u32 cont = 1;
    while (cont)
    {
        u32 byte = 0;
        byte = read(0, 1);
        if ((shift == 28) & (byte > 0x0F)) { trap(0); }
        value = ((byte & 0x7F) << shift) | value;
        shift = shift + 7;
        cont = (byte & 0x80) != 0;
    }
    return value;
`)

function countPrefixWidth(maxLength: number): number
{
    return maxLength <= 0xFF ? 1 : maxLength <= 0xFFFF ? 2 : 4
}

/** Statement writing the count in `count`: fixed-width when `maxLength`
 *  bounds it, LEB128 when unbounded. */
export function writeCount(maxLength: number | undefined, count: string): IrFragment
{
    return maxLength === undefined
        ? ir`${leb128Encode}(${count});`
        : ir`write(0, ${countPrefixWidth(maxLength)}, ${count});`
}

/** Statement reading `writeCount`'s prefix into `count`. */
export function readCount(maxLength: number | undefined, count: string): IrFragment
{
    return maxLength === undefined
        ? ir`${count} = ${leb128Decode}();`
        : ir`${count} = read(0, ${countPrefixWidth(maxLength)});`
}
