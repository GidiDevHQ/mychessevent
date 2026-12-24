import { validate } from "class-validator";
import { UpdateProfileDto } from "./update-profile.dto";

describe("UpdateProfileDto", () => {
  it("accepts optional profile edits and nulls for clearing nullable fields", async () => {
    const dto = Object.assign(new UpdateProfileDto(), {
      bio: null,
      location: "London",
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it("rejects invalid usernames and excessively long profile text", async () => {
    const dto = Object.assign(new UpdateProfileDto(), {
      username: "not a username",
      bio: "x".repeat(501),
    });

    const errors = await validate(dto);
    expect(errors.map(({ property }) => property)).toEqual(
      expect.arrayContaining(["username", "bio"]),
    );
  });

  it("rejects null for required profile fields", async () => {
    const dto = Object.assign(new UpdateProfileDto(), { displayName: null });

    const errors = await validate(dto);
    expect(errors.map(({ property }) => property)).toContain("displayName");
  });
});
