/** Reproduce the binary milliarcsecond longitude residual samples against the pinned Astronomy Engine. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../../', import.meta.url));
const astronomy = createRequire(import.meta.url)('astronomy-engine');
const [referencePath, kernelPath] = process.argv.slice(2);
if (!referencePath || !kernelPath) throw Error('Supply the generated reference JSON and original DE440s kernel.');
const input=JSON.parse(fs.readFileSync(referencePath));
const buffer=Buffer.alloc(input.rows.length*2);let maximum=0;
for(const [i,nasa] of input.rows.entries()){
 const tt=input.start+i*input.step-2451545;
 // astronomy-engine's 1e-12-day inverse can oscillate between adjacent
 // doubles at a binary exponent transition. The bounded inverse keeps the
 // nearest representable UT; the requested TT drives the lunar series.
 let earthClock=new astronomy.AstroTime(tt);
 for (let j=0; j<5; j++){
  const error=tt-earthClock.tt;
  if(Math.abs(error)<1e-12)break;
  earthClock=earthClock.AddDays(error);
 }
 earthClock.tt=tt;
 const mean=astronomy.EclipticGeoMoon(earthClock).lon-astronomy.e_tilt(earthClock).dpsi/3600;
 const correction=Math.round((((nasa-mean+540)%360)-180)*3600000);
 if(Math.abs(correction)>32767)throw Error('Correction outside signed 16-bit range on JD '+(input.start+i));
 maximum=Math.max(maximum,Math.abs(correction));buffer.writeInt16LE(correction,2*i);
}
// The signal is smooth. Store two discrete differences before compression.
for (let pass = 0; pass < 2; pass++) {
 let previous = 0;
 for (let i = 0; i < buffer.length; i += 2) {
  const current = buffer.readInt16LE(i);
  buffer.writeInt16LE(current - previous, i);
  previous = current;
 }
}
const object = {
 firstTtJulianDay: input.start, stepDays: input.step, samples: input.rows.length,
 units: 'milliarcseconds', encoding: 'brotli signed-int16-le second differences', kernel: 'DE440s',
 kernelSha256: createHash('sha256').update(fs.readFileSync(kernelPath)).digest('hex'),
 astronomyEngine: '2.1.19', secondDifferences: zlib.brotliCompressSync(buffer).toString('base64')
};
fs.writeFileSync(path.join(root, 'fixtures/astrology/jpl-de440s-lunar-corrections.json'), JSON.stringify(object) + '\n');
console.log(input.rows.length, maximum);
