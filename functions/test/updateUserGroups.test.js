// updateUserGroups: valida que los grupos nuevos existan. Admin SDK falso.
const { test, describe, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { docSet, db, reset, rejectedWith } = require("./helpers/fakeAdmin");

const { updateUserGroups } = require("../index.js");

const ADMIN = { uid: "caller", token: { admin: true } };
const call = (data, auth = ADMIN) =>
  updateUserGroups.run({ auth, data, rawRequest: {} });

describe("updateUserGroups", () => {
  beforeEach(() => {
    reset();
    db.groups.add("a@g.us");
    db.groups.add("b@g.us");
  });

  test("guarda grupos que existen", async () => {
    await call({ uid: "u", allowedGroups: ["a@g.us", "b@g.us"] });
    assert.deepEqual(docSet.mock.calls[0].arguments[0], {
      allowedGroups: ["a@g.us", "b@g.us"],
    });
  });

  test("lista vacía: permite quitar todos los grupos", async () => {
    await call({ uid: "u", allowedGroups: [] });
    assert.equal(docSet.mock.callCount(), 1);
  });

  test("grupo inexistente: not-found y no escribe", async () => {
    await assert.rejects(
      call({ uid: "u", allowedGroups: ["a@g.us", "x@g.us"] }),
      rejectedWith("not-found")
    );
    assert.equal(docSet.mock.callCount(), 0);
  });

  test("un grupo que el usuario ya tenía no se vuelve a exigir", async () => {
    db.userDocs.u = { allowedGroups: ["viejo@g.us"] };
    await call({ uid: "u", allowedGroups: ["viejo@g.us", "a@g.us"] });
    assert.equal(docSet.mock.callCount(), 1);
  });

  test("entradas que no son texto: invalid-argument", async () => {
    await assert.rejects(
      call({ uid: "u", allowedGroups: ["a@g.us", 5] }),
      rejectedWith("invalid-argument")
    );
    await assert.rejects(
      call({ uid: "u", allowedGroups: [""] }),
      rejectedWith("invalid-argument")
    );
  });

  test("no admin: permission-denied", async () => {
    await assert.rejects(
      call({ uid: "u", allowedGroups: [] }, { uid: "c", token: {} }),
      rejectedWith("permission-denied")
    );
  });
});
