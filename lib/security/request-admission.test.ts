import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import {
  classifyRequestBudget,
  requiresRequestAdmission,
} from "@/lib/security/request-admission";

describe("request admission classification", () => {
  it.each(["GET", "HEAD"])("admits guest and course-list %s requests including prefetch", (method) => {
    for (const path of ["/guest/books/123", "/courses/10000000-0000-4000-8000-000000000001"]) {
      const request = new NextRequest(`https://library.example.edu${path}`, {
        method, headers: { "next-router-prefetch": "1", purpose: "prefetch" },
      });
      expect(requiresRequestAdmission(request)).toBe(true);
      expect(classifyRequestBudget(request)).toEqual({ scope: "request:guest", limit: 60 });
    }
    expect(requiresRequestAdmission(new NextRequest("https://library.example.edu/guestbook"))).toBe(false);
    expect(requiresRequestAdmission(new NextRequest("https://library.example.edu/courses-notes"))).toBe(false);
  });
  it.each(["/api/health", "/api/health/live"])(
    "keeps the %s probe outside admission dependencies",
    (pathname) => {
      expect(
        requiresRequestAdmission(
          new NextRequest(`https://library.example.edu${pathname}`),
        ),
      ).toBe(false);
    },
  );

  it("admits reads, commands, sensitive operations, and Server Actions", () => {
    const read = new NextRequest("https://library.example.edu/api/books");
    const command = new NextRequest(
      "https://library.example.edu/api/reviews/book-id",
      { method: "POST" },
    );
    const sensitive = new NextRequest(
      "https://library.example.edu/api/admin/send-due-reminders",
      { method: "POST" },
    );
    const serverAction = new NextRequest(
      "https://library.example.edu/my-profile",
      { method: "POST" },
    );

    expect(classifyRequestBudget(read)).toEqual({
      scope: "request:read",
      limit: 300,
    });
    expect(classifyRequestBudget(command)).toEqual({
      scope: "request:command",
      limit: 120,
    });
    expect(classifyRequestBudget(sensitive)).toEqual({
      scope: "request:sensitive",
      limit: 30,
    });
    expect(requiresRequestAdmission(serverAction)).toBe(true);
  });

  it("budgets session reads separately from sign-in and other auth actions", () => {
    for (const method of ["GET", "HEAD"]) {
      const session = new NextRequest(
        "https://library.example.edu/api/auth/session",
        { method },
      );
      expect(classifyRequestBudget(session)).toEqual({
        scope: "request:read",
        limit: 300,
      });
    }

    for (const [path, method] of [
      ["/api/auth/session", "POST"],
      ["/api/auth/csrf", "GET"],
      ["/api/auth/callback/credentials", "POST"],
    ]) {
      expect(
        classifyRequestBudget(
          new NextRequest(`https://library.example.edu${path}`, { method }),
        ),
      ).toEqual({ scope: "request:sensitive", limit: 30 });
    }
  });

  it("does not spend budgets on document reads or CORS preflight", () => {
    expect(
      requiresRequestAdmission(
        new NextRequest("https://library.example.edu/library"),
      ),
    ).toBe(false);
    expect(
      requiresRequestAdmission(
        new NextRequest("https://library.example.edu/api/books", {
          method: "OPTIONS",
        }),
      ),
    ).toBe(false);
  });
});
