// Un admin normal no puede tocar a un superAdmin; el borrado de un superAdmin
// se rechaza para todos. Admin SDK falso, sin emulador.
const { test, describe, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { authFake, target, reset, rejectedWith } = require("./helpers/fakeAdmin");

const { deleteUser, updateUserPassword, toggleUserStatus } = require("../index.js");

const ADMIN = { uid: "caller", token: { admin: true } };
const SUPER = { uid: "caller", token: { admin: true, superAdmin: true } };

const cases = [
  ["updateUserPassword", updateUserPassword, { uid: "t", newPassword: "abc123" }, "updateUser", true],
  ["toggleUserStatus", toggleUserStatus, { uid: "t", disabled: true }, "updateUser", true],
  ["deleteUser", deleteUser, { uid: "t" }, "deleteUser", false],
];

for (const [name, fn, data, sdkCall, superCanAct] of cases) {
  describe(name, () => {
    beforeEach(() => reset());
    const run = (auth) => fn.run({ auth, data, rawRequest: {} });

    test("admin normal sobre superAdmin: rechaza y no escribe", async () => {
      target({ admin: true, superAdmin: true });
      await assert.rejects(run(ADMIN), rejectedWith("permission-denied"));
      assert.equal(authFake[sdkCall].mock.callCount(), 0);
    });

    test(`superAdmin sobre superAdmin: ${superCanAct ? "permite" : "rechaza"}`, async () => {
      target({ admin: true, superAdmin: true });
      if (superCanAct) {
        await run(SUPER);
        assert.equal(authFake[sdkCall].mock.callCount(), 1);
      } else {
        await assert.rejects(run(SUPER), rejectedWith("permission-denied"));
        assert.equal(authFake[sdkCall].mock.callCount(), 0);
      }
    });

    test("admin sobre usuario normal: permite", async () => {
      target({});
      await run(ADMIN);
      assert.equal(authFake[sdkCall].mock.callCount(), 1);
    });

    test("objetivo inexistente: not-found", async () => {
      authFake.getUser.mock.mockImplementation(async () => {
        throw Object.assign(new Error("x"), { code: "auth/user-not-found" });
      });
      await assert.rejects(run(ADMIN), rejectedWith("not-found"));
    });
  });
}
