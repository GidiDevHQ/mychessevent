jest.mock("@nestjs/common", () => ({
  ConflictException: class ConflictException extends Error {},
  Injectable: () => (target: object) => target,
  NotFoundException: class NotFoundException extends Error {},
}));

jest.mock("@/prisma/prisma.service", () => ({
  PrismaService: class PrismaServiceMock {},
}));

jest.mock("@prisma/client", () => {
  class PrismaClientKnownRequestError extends Error {
    code: string;

    constructor(
      message: string,
      options: { code: string; clientVersion: string },
    ) {
      super(message);
      this.code = options.code;
    }
  }

  return {
    Prisma: { PrismaClientKnownRequestError },
  };
});

import { Prisma } from "@prisma/client";
import type { PrismaService } from "@/prisma/prisma.service";
import { ProfilesService } from "./profiles.service";

describe("ProfilesService", () => {
  const findUnique = jest.fn();
  const update = jest.fn();
  const profile = { id: "profile-1", userId: "user-1", username: "player" };
  const service = new ProfilesService({
    profile: { findUnique, update },
  } as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns the profile belonging to the authenticated user", async () => {
    findUnique.mockResolvedValue(profile);

    await expect(service.getMyProfile("user-1")).resolves.toBe(profile);
    expect(findUnique).toHaveBeenCalledWith({ where: { userId: "user-1" } });
  });

  it("returns not found when the user has no profile", async () => {
    findUnique.mockResolvedValue(null);

    await expect(service.getMyProfile("user-1")).rejects.toThrow(
      "Profile not found.",
    );
  });

  it("updates only the authenticated user's profile", async () => {
    const dto = { bio: "Chess player", location: "London" };
    update.mockResolvedValue({ ...profile, ...dto });

    await expect(service.updateMyProfile("user-1", dto)).resolves.toMatchObject(
      dto,
    );
    expect(update).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      data: dto,
    });
  });

  it("reports duplicate usernames as a conflict", async () => {
    update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint", {
        code: "P2002",
        clientVersion: "test",
      }),
    );

    await expect(
      service.updateMyProfile("user-1", { username: "taken" }),
    ).rejects.toThrow("Username already taken.");
  });
});
