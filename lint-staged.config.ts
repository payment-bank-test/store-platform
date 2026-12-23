import type { Configuration } from 'lint-staged';

const config: Configuration = { '*.{json,yml,yaml,md,ts}': ['prettier --write'] };

export default config;
