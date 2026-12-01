// Layer boundaries of Clean Architecture (issue #6).
//
// Each block uses ESLint's built-in `no-restricted-imports` rule, so a
// forbidden import is a lint error in the editor, in the pre-commit hook and
// in CI. The dependency rule is documented in the client repo's
// docs/architecture.md §2.
//
// This file is CommonJS so that both eslint.config.mjs and the Jest test
// (test/architecture/eslint-boundaries.spec.ts) can load it.

const FILES = '**/*.ts';

/**
 * Matches a relative import climbing out to one of `layers`
 * (`../../frameworks/...`).
 *
 * @param {string[]} layers
 * @returns {string}
 */
function layerImportRegex(layers) {
  return `^(\\.\\./)+(${layers.join('|')})(/|$)`;
}

/**
 * Restriction for a layer: it cannot import the layers outside it.
 *
 * @param {string[]} outerLayers
 * @param {string} layer
 */
function outerLayersPattern(outerLayers, layer) {
  return {
    regex: layerImportRegex(outerLayers),
    message: `The ${layer} layer cannot import ${outerLayers.join(', ')}: dependencies only point inwards.`,
  };
}

// `no-restricted-imports` has no "any external package" option, so the
// domain and the application layer forbid every specifier that is not
// relative (`./` or `../`).
const EXTERNAL_PACKAGE_REGEX = '^(?!\\.{1,2}/)';

const DOMAIN_EXTERNAL_PACKAGE_PATTERN = {
  regex: EXTERNAL_PACKAGE_REGEX,
  message:
    'The domain cannot import external packages or outer layers: it is plain TypeScript (ADR-03).',
};

const APPLICATION_EXTERNAL_PACKAGE_PATTERN = {
  regex: EXTERNAL_PACKAGE_REGEX,
  message:
    'The application layer cannot import external packages: use cases reach frameworks and libraries only through ports.',
};

// Clean Architecture Ch. 28 (The Test Boundary): production code under src/
// never imports test suites or the Testing API under test/.
const TEST_BOUNDARY_PATTERN = {
  regex: '^(\\.\\./)+test(/|$)',
  message:
    'Production code cannot import from test/: tests are an external component (The Test Boundary, Clean Architecture Ch. 28).',
};

const DOMAIN_PATTERNS = [
  TEST_BOUNDARY_PATTERN,
  DOMAIN_EXTERNAL_PACKAGE_PATTERN,
  outerLayersPattern(['application', 'adapters', 'frameworks'], 'domain'),
];

/**
 * Builds the boundary blocks of the ESLint flat config.
 *
 * @returns {import('eslint').Linter.Config[]}
 */
function layerBoundaries() {
  const restrict = (patterns) => ({
    'no-restricted-imports': ['error', { patterns }],
  });

  return [
    { files: [`src/domain/${FILES}`], rules: restrict(DOMAIN_PATTERNS) },
    {
      files: [`src/application/${FILES}`],
      rules: restrict([
        TEST_BOUNDARY_PATTERN,
        APPLICATION_EXTERNAL_PACKAGE_PATTERN,
        outerLayersPattern(['adapters', 'frameworks'], 'application'),
      ]),
    },
    {
      files: [`src/adapters/${FILES}`],
      rules: restrict([
        TEST_BOUNDARY_PATTERN,
        outerLayersPattern(['frameworks'], 'adapters'),
      ]),
    },
    // src/frameworks is the outermost layer (it wires use cases via
    // useFactory), so its only restriction is the test boundary.
    {
      files: [`src/frameworks/${FILES}`],
      rules: restrict([TEST_BOUNDARY_PATTERN]),
    },
  ];
}

module.exports = { layerBoundaries };
