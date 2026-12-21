import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  type TestUser,
  anonClient,
  clientKey,
  createProfileFor,
  createSignedInUser,
  deleteUser,
  serviceClient,
  submit,
  uniqueUsername,
} from "./supabase";

const PERMISSION_DENIED = "42501";

let alice: TestUser;
let bob: TestUser;
let aliceUsername: string;
let bobUsername: string;

async function sendTo(username: string, body: string) {
  return submit(username, body);
}

async function messageIdFor(username: string, body: string): Promise<string> {
  const { data, error } = await sendTo(username, body);
  expect(error).toBeNull();
  expect(data).toBe("sent");
  return body;
}

beforeAll(async () => {
  alice = await createSignedInUser();
  bob = await createSignedInUser();
  aliceUsername = await createProfileFor(alice);
  bobUsername = await createProfileFor(bob);
});

afterAll(async () => {
  await deleteUser(alice.id);
  await deleteUser(bob.id);
});

describe("anonymous visitors", () => {
  it("cannot read profiles or messages directly", async () => {
    const anon = anonClient();
    const profiles = await anon.from("profiles").select("*");
    expect(profiles.error?.code).toBe(PERMISSION_DENIED);
    const messages = await anon.from("messages").select("*");
    expect(messages.error?.code).toBe(PERMISSION_DENIED);
  });

  it("cannot insert messages directly", async () => {
    const { error } = await anonClient()
      .from("messages")
      .insert({ recipient_id: alice.id, body: "direct insert" });
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("cannot call the submission or auth rate-limit functions", async () => {
    const anon = anonClient();
    const direct = await anon.rpc("submit_anonymous_message", {
      p_username: aliceUsername,
      p_body: "bypass the server",
      p_client_key: clientKey(),
      p_network_key: clientKey(),
      p_pair_key: clientKey(),
      p_network_pair_key: clientKey(),
    });
    expect(direct.error?.code).toBe(PERMISSION_DENIED);

    // Nor through the legacy compatibility signatures.
    const legacy = await anon.rpc("submit_anonymous_message", {
      p_username: aliceUsername,
      p_body: "bypass the server",
      p_client_key: clientKey(),
    });
    expect(legacy.error?.code).toBe(PERMISSION_DENIED);
    const legacyLimiter = await anon.rpc("check_auth_rate_limit", {
      p_action: "sign_in",
      p_client_key: clientKey(),
    });
    expect(legacyLimiter.error?.code).toBe(PERMISSION_DENIED);

    const limiter = await anon.rpc("check_auth_rate_limit", {
      p_action: "sign_in",
      p_client_key: clientKey(),
      p_network_key: clientKey(),
      p_account_key: clientKey(),
    });
    expect(limiter.error?.code).toBe(PERMISSION_DENIED);

    const failure = await anon.rpc("record_failed_sign_in", { p_account_key: clientKey() });
    expect(failure.error?.code).toBe(PERMISSION_DENIED);

    // Clearing someone's failure count must be server-only too.
    const success = await anon.rpc("record_successful_sign_in", { p_account_key: clientKey() });
    expect(success.error?.code).toBe(PERMISSION_DENIED);
  });

  it("can look up only the public fields of a profile", async () => {
    const { data, error } = await anonClient().rpc("get_public_profile", {
      p_username: aliceUsername.toUpperCase(),
    });
    expect(error).toBeNull();
    expect(data).toEqual([
      { username: aliceUsername, display_name: null, accepting_messages: true },
    ]);
  });

  it("gets no row for an unknown username", async () => {
    const { data } = await anonClient().rpc("get_public_profile", { p_username: "nobody_here" });
    expect(data).toEqual([]);
  });
});

describe("authenticated recipients and profiles", () => {
  it("can read their own profile but not someone else's", async () => {
    const own = await alice.client.from("profiles").select("id, username");
    expect(own.error).toBeNull();
    expect(own.data).toEqual([{ id: alice.id, username: aliceUsername }]);

    const other = await alice.client.from("profiles").select("id").eq("id", bob.id);
    expect(other.data).toEqual([]);
  });

  it("gets no profile automatically at signup (created during onboarding)", async () => {
    const fresh = await createSignedInUser();
    try {
      const { data } = await fresh.client.from("profiles").select("id");
      expect(data).toEqual([]);
    } finally {
      await deleteUser(fresh.id);
    }
  });

  it("cannot create a profile for another user", async () => {
    const intruder = await createSignedInUser();
    try {
      const { error } = await intruder.client
        .from("profiles")
        .insert({ id: bob.id, username: uniqueUsername() });
      expect(error?.code).toBe(PERMISSION_DENIED);
    } finally {
      await deleteUser(intruder.id);
    }
  });

  it("cannot update someone else's profile", async () => {
    const { data } = await alice.client
      .from("profiles")
      .update({ accepting_messages: false })
      .eq("id", bob.id)
      .select("id");
    expect(data).toEqual([]);

    const check = await anonClient().rpc("get_public_profile", { p_username: bobUsername });
    expect(check.data?.[0]?.accepting_messages).toBe(true);
  });

  it("cannot change their username after creation", async () => {
    const { error } = await alice.client
      .from("profiles")
      .update({ username: uniqueUsername() })
      .eq("id", alice.id);
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("cannot call submit_anonymous_message directly", async () => {
    const { error } = await alice.client.rpc("submit_anonymous_message", {
      p_username: bobUsername,
      p_body: "hello",
      p_client_key: clientKey(),
      p_network_key: clientKey(),
      p_pair_key: clientKey(),
      p_network_pair_key: clientKey(),
    });
    expect(error?.code).toBe(PERMISSION_DENIED);
    const limiter = await alice.client.rpc("record_failed_sign_in", { p_account_key: clientKey() });
    expect(limiter.error?.code).toBe(PERMISSION_DENIED);
    const clearing = await alice.client.rpc("record_successful_sign_in", {
      p_account_key: clientKey(),
    });
    expect(clearing.error?.code).toBe(PERMISSION_DENIED);
  });

  it("enforces username format, reserved names and uniqueness in the database", async () => {
    const user = await createSignedInUser();
    try {
      for (const username of ["ab", "Has_Upper", "has-dash", "admin", "a".repeat(25)]) {
        const { error } = await user.client.from("profiles").insert({ id: user.id, username });
        expect(error?.code, username).toBe("23514");
      }
      const duplicate = await user.client
        .from("profiles")
        .insert({ id: user.id, username: aliceUsername });
      expect(duplicate.error?.code).toBe("23505");
    } finally {
      await deleteUser(user.id);
    }
  });
});

describe("retired usernames", () => {
  it("a deleted account's username cannot be registered again", async () => {
    const first = await createSignedInUser();
    const username = await createProfileFor(first);
    await deleteUser(first.id);
    const second = await createSignedInUser();
    try {
      const { error } = await second.client.from("profiles").insert({ id: second.id, username });
      expect(error?.code).toBe("23505");
      expect(error?.message ?? "").not.toContain("profiles_pkey");
    } finally {
      await deleteUser(second.id);
    }
  });

  it("deleting a user without a profile still works", async () => {
    const user = await createSignedInUser();
    const { error } = await serviceClient().auth.admin.deleteUser(user.id);
    expect(error).toBeNull();
    const lookup = await serviceClient().auth.admin.getUserById(user.id);
    expect(lookup.data.user).toBeNull();
  });
});

describe("message ownership", () => {
  it("shows a message only to its recipient", async () => {
    const body = await messageIdFor(aliceUsername, `ownership ${clientKey()}`);

    const mine = await alice.client.from("messages").select("id, body").eq("body", body);
    expect(mine.data).toHaveLength(1);
    const messageId = mine.data?.[0]?.id;
    expect(messageId).toBeDefined();

    const theirs = await bob.client
      .from("messages")
      .select("id")
      .eq("id", messageId ?? "");
    expect(theirs.data).toEqual([]);

    const bobUpdate = await bob.client
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("id", messageId ?? "")
      .select("id");
    expect(bobUpdate.data).toEqual([]);

    const bobDelete = await bob.client
      .from("messages")
      .delete()
      .eq("id", messageId ?? "")
      .select("id");
    expect(bobDelete.data).toEqual([]);

    const stillThere = await alice.client
      .from("messages")
      .select("read_at")
      .eq("id", messageId ?? "");
    expect(stillThere.data).toEqual([{ read_at: null }]);
  });

  it("lets the recipient mark read and delete, but not edit the message", async () => {
    const body = await messageIdFor(aliceUsername, `lifecycle ${clientKey()}`);
    const { data } = await alice.client.from("messages").select("id").eq("body", body).single();
    const id = data?.id ?? "";

    const edit = await alice.client.from("messages").update({ body: "tampered" }).eq("id", id);
    expect(edit.error?.code).toBe(PERMISSION_DENIED);

    const read = await alice.client
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id)
      .select("read_at");
    expect(read.data?.[0]?.read_at).not.toBeNull();

    const removed = await alice.client.from("messages").delete().eq("id", id).select("id");
    expect(removed.data).toEqual([{ id }]);
  });

  it("stores no sender information with a message", async () => {
    const body = await messageIdFor(aliceUsername, `columns ${clientKey()}`);
    const { data } = await alice.client.from("messages").select("*").eq("body", body).single();
    expect(Object.keys(data ?? {}).sort()).toEqual(
      ["body", "created_at", "id", "read_at", "recipient_id"].sort(),
    );
  });

  it("gives the service role no direct table access", async () => {
    const service = serviceClient();
    const read = await service.from("messages").select("id");
    expect(read.error?.code).toBe(PERMISSION_DENIED);
    const write = await service.from("messages").insert({ recipient_id: alice.id, body: "x" });
    expect(write.error?.code).toBe(PERMISSION_DENIED);
    const profiles = await service.from("profiles").select("id");
    expect(profiles.error?.code).toBe(PERMISSION_DENIED);
  });

  it("deletes a recipient's messages when their account is deleted", async () => {
    const temp = await createSignedInUser();
    const username = await createProfileFor(temp);
    await messageIdFor(username, "to be removed");
    await deleteUser(temp.id);
    const lookup = await anonClient().rpc("get_public_profile", { p_username: username });
    expect(lookup.data).toEqual([]);
  });
});

describe("submit_anonymous_message", () => {
  it("trims and accepts up to 2000 characters, counting emoji as one", async () => {
    expect((await sendTo(aliceUsername, `  ${"a".repeat(2000)}  `)).data).toBe("sent");
    expect((await sendTo(aliceUsername, "😀".repeat(2000))).data).toBe("sent");
  });

  it("rejects empty, blank and oversized bodies", async () => {
    expect((await sendTo(aliceUsername, "")).data).toBe("invalid");
    expect((await sendTo(aliceUsername, "   \n ")).data).toBe("invalid");
    expect((await sendTo(aliceUsername, "a".repeat(2001))).data).toBe("invalid");
  });

  it("reports unknown usernames", async () => {
    expect((await sendTo("no_such_user_x", "hello")).data).toBe("not_found");
  });

  it("refuses messages while the inbox is paused, checked at write time", async () => {
    const paused = await alice.client
      .from("profiles")
      .update({ accepting_messages: false })
      .eq("id", alice.id)
      .select("accepting_messages");
    expect(paused.data).toEqual([{ accepting_messages: false }]);

    const body = `while paused ${clientKey()}`;
    expect((await sendTo(aliceUsername, body)).data).toBe("paused");
    const stored = await alice.client.from("messages").select("id").eq("body", body);
    expect(stored.data).toEqual([]);

    await alice.client.from("profiles").update({ accepting_messages: true }).eq("id", alice.id);
    expect((await sendTo(aliceUsername, body)).data).toBe("sent");
  });

  it("rejects malformed sender keys", async () => {
    const short = await submit(aliceUsername, "hello", { client: "short", network: clientKey() });
    expect(short.error?.code).toBe("22023");
    const noNetwork = await submit(aliceUsername, "hello", { client: clientKey(), network: "" });
    expect(noNetwork.error?.code).toBe("22023");
  });
});
