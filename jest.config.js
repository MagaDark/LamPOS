module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>/apps/api/test"],
  testMatch: ["**/*.spec.ts"],
  moduleFileExtensions: ["ts", "js", "json"],
  testTimeout: 60000,
  transform: {
    "^.+\\.ts$": ["ts-jest", { tsconfig: "apps/api/tsconfig.json" }],
  },
};
