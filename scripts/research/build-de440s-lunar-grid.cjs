// Older reproducibility notes use this command path.
import('./build-de440s-lunar-grid.mjs').catch(error => {
  console.error(error);
  process.exitCode = 1;
});
