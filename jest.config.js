/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo",
  moduleNameMapper: {
    // Mesma ordem do tsconfig: @/assets aponta para a pasta assets da raiz.
    "^@/assets/(.*)$": "<rootDir>/assets/$1",
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  testMatch: ["<rootDir>/__tests__/**/*.test.{ts,tsx}"],
  collectCoverageFrom: [
    "src/**/*.{ts,tsx}",
    "!src/app/**",
    // Sem código executável: barrels, tipos e contratos puros.
    "!src/**/index.ts",
    "!src/**/*.types.ts",
    "!src/**/*.d.ts",
    "!src/model/datasources/**",
    "!src/model/services/**",
    "!src/usecase/I*.ts",
    "!src/usecase/i*.ts",
    // Bootstrap: sobem processo/servidor/cliente e não têm regra de negócio.
    "!src/infra/http/server.ts",
    "!src/infra/database/**",
    "!src/di/**",
  ],
  testTimeout: 30000,
  coverageThreshold: {
    global: {
      statements: 80,
      branches: 80,
      functions: 80,
      lines: 80,
    },
  },
};
