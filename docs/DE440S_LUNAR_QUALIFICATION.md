# Offline lunar-position qualification

The independent chart entry point `calculateDe440sLunarChart` accepts Lahiri charts for civil birth years 1900–2099. It uses the product's existing civil-to-terrestrial time conversion. The model draws on NASA/JPL DE440s to refine the geocentric apparent lunar longitude. The Nakshatra, Pada, Vimshottari start and lunar velocity use that same longitude. The default chart provider continues to use its established lunar method.

The offline table contains the difference between two mean-ecliptic-of-date longitudes, sampled uniformly every six hours of TT. The reference is the apparent geocentric Moon from DE440s, transformed by Skyfield and reduced by that frame's nutation in longitude. The baseline is Astronomy Engine 2.1.19's lunar series reduced by its own nutation. The common IAE J2000/P03 Lahiri origin cancels in the difference. The runtime interpolates the milliarcsecond offsets with central-difference cubic Hermite interpolation. This table is specific to that Astronomy Engine version. Regenerate it and rerun the frozen tests before changing the underlying series. Historical and forecast clock differences, uncertain recorded birth times, and ephemeris conventions can move extremely close boundaries.

The independent QA register includes 324 boundary and sector-centre inputs, 850 additional off-grid instants, and 216 instants bracketing lunar crossings in four additional epochs. All 1,390 sectors and birth lords matched the direct DE440s calculation at the same TT. Maximum observed longitude error was 0.000924 arcsecond. The case-level machine-readable project receipt preserves the input, measured result and comparator. Run the maintained regression subset with `node scripts/qa-dasha-lunar-frame.mjs`.

## Reproduce the offline table

Download NASA's `de440s.bsp`, compare its SHA-256 with the grid's `kernelSha256`, and use Python with Skyfield 1.55, jplephem 2.24, sgp4 2.27, and NumPy. In a repository checkout with its pinned Node dependencies installed, run the following with paths to the downloaded kernel and an intermediate file.

```sh
OPENBLAS_NUM_THREADS=1 python scripts/research/build-de440s-lunar-reference.py /path/to/de440s.bsp /tmp/lunar-reference.json
node scripts/research/build-de440s-lunar-grid.mjs /tmp/lunar-reference.json /path/to/de440s.bsp
node scripts/qa-dasha-lunar-frame.mjs
```

The derived numerical grid can be reproduced offline once the kernel is available. NASA’s kernel and Skyfield are offline generation inputs. The runtime uses the derived offsets and its existing Astronomy Engine dependency. The accuracy comparison concerns lunar position and conventional sector mapping. Commercial strength-table parity and interpretive sign-off have their own criteria.

NASA/JPL, Park et al., *The JPL Planetary and Lunar Ephemerides DE440 and DE441*. [Ephemeris documentation](https://ssd.jpl.nasa.gov/planets/eph_export.html) · [DE440s kernel](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/de440s.bsp). Independent reference calculations used [Skyfield](https://rhodesmill.org/skyfield/). The local Horizons receipt records quantity 31, whose [frame conventions](https://ssd.jpl.nasa.gov/horizons/manual.html#obsquan) differ from the mean Lahiri frame.
