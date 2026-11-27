// Project-specific lint rules, loaded by Oxlint as a JS plugin (.oxlintrc.json).
// Each rule enforces a requirement in specs/tech-stack.md; the self-test in
// tools/lint-selftest proves each one still fires.

const ROLE_NAMES = new Set(["manager", "crew"]);

const isRoleLiteral = (node) =>
  node && node.type === "Literal" && typeof node.value === "string" && ROLE_NAMES.has(node.value);

export default {
  meta: { name: "farm" },
  rules: {
    // ST-5 / SC-14: permission checks ask for a capability via can(), never a role name.
    // Only the roles module (src/domain/roles.ts) may compare role names.
    "no-role-name-comparison": {
      meta: {
        type: "problem",
        messages: {
          role: "ST-5: compare capabilities with can(), not role names. Only the roles module may name roles.",
        },
      },
      create(context) {
        return {
          BinaryExpression(node) {
            if (!["===", "!==", "==", "!="].includes(node.operator)) return;
            if (isRoleLiteral(node.left) || isRoleLiteral(node.right)) {
              context.report({ node, messageId: "role" });
            }
          },
          SwitchCase(node) {
            if (isRoleLiteral(node.test)) context.report({ node, messageId: "role" });
          },
        };
      },
    },
  },
};
