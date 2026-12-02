"use server";

import { randomUUID } from "crypto";
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/database/drizzle";
import {
  books,
  courseReadingListItems,
  courseReadingLists,
  auditLogs,
  learningResources,
  missingTitleRequests,
  resourceLinkReports,
  savedTitles,
} from "@/database/schema";
import { logAdminAction } from "@/lib/admin/audit";
import { requireAdmin, requireApprovedUser } from "@/lib/security/auth-guards";
import { isGuestId } from "@/lib/guest/params";

export type LibraryFeatureActionState = { message: string; success: boolean };

const failed = (message: string): LibraryFeatureActionState => ({ message, success: false });
const succeeded = (message: string): LibraryFeatureActionState => ({ message, success: true });
const textField = (data: FormData, key: string) => {
  const value = data.get(key);
  return typeof value === "string" ? value.trim() : "";
};

export async function toggleSavedTitle(
  _previous: LibraryFeatureActionState,
  data: FormData,
): Promise<LibraryFeatureActionState> {
  const guard = await requireApprovedUser();
  if (!guard.ok) return failed(guard.message);
  const id = textField(data, "id");
  const kind = textField(data, "kind");
  if (!isGuestId(id) || !["book", "resource"].includes(kind)) return failed("That title could not be saved.");
  try {
    const isBook = kind === "book";
    const [record] = await db
      .select({ id: isBook ? books.id : learningResources.id })
      .from(isBook ? books : learningResources)
      .where(and(
        eq(isBook ? books.id : learningResources.id, id),
        isBook ? eq(books.isActive, true) : eq(learningResources.verificationStatus, "VERIFIED"),
      ))
      .limit(1);
    if (!record) return failed("This title is no longer available.");
    await db.insert(savedTitles).values({
      userId: guard.user.id,
      bookId: isBook ? id : null,
      resourceId: isBook ? null : id,
    }).onConflictDoNothing();
    revalidatePath("/my-library");
    return succeeded("Saved to your library.");
  } catch {
    return failed("The title could not be saved. Try again.");
  }
}

export async function removeSavedTitle(data: FormData) {
  const guard = await requireApprovedUser();
  if (!guard.ok) return;
  const id = textField(data, "id");
  if (!isGuestId(id)) return;
  await db.delete(savedTitles).where(and(eq(savedTitles.id, id), eq(savedTitles.userId, guard.user.id)));
  revalidatePath("/my-library");
}

export async function requestMissingTitle(
  _previous: LibraryFeatureActionState,
  data: FormData,
): Promise<LibraryFeatureActionState> {
  const guard = await requireApprovedUser();
  if (!guard.ok) return failed(guard.message);
  const title = textField(data, "title").slice(0, 255);
  const author = textField(data, "author").slice(0, 255) || null;
  const isbn = textField(data, "isbn").replaceAll(/[^0-9Xx]/gu, "").toUpperCase() || null;
  const courseCode = textField(data, "courseCode").slice(0, 32) || null;
  const reason = textField(data, "reason").slice(0, 1000);
  if (title.length < 2 || (isbn && !/^(?:\d{9}[\dX]|\d{13})$/u.test(isbn))) {
    return failed("Enter a title and a valid ISBN if you have one.");
  }
  const normalizedTitle = title.normalize("NFKC").toLocaleLowerCase("en").replaceAll(/\s+/gu, " ");
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${guard.user.id}, 0))`);
      const [active] = await tx.select({ total: count() }).from(missingTitleRequests).where(and(
        eq(missingTitleRequests.requesterId, guard.user.id),
        sql`${missingTitleRequests.status} in ('PENDING', 'ALTERNATIVE')`,
      ));
      if (Number(active?.total ?? 0) >= 5) throw new Error("REQUEST_LIMIT");
      await tx.insert(missingTitleRequests).values({
        requesterId: guard.user.id,
        title,
        normalizedTitle,
        author,
        isbn,
        courseCode,
        reason,
      });
    });
    revalidatePath("/my-library");
    revalidatePath("/admin/title-requests");
    return succeeded("Your request was sent to library staff.");
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (error instanceof Error && error.message === "REQUEST_LIMIT") return failed("You can have up to five active title requests.");
    if (code === "23505") return failed("You already have an open request for this title.");
    return failed("The request could not be submitted. Try again.");
  }
}

export async function reportResourceLink(
  _previous: LibraryFeatureActionState,
  data: FormData,
): Promise<LibraryFeatureActionState> {
  const guard = await requireApprovedUser();
  if (!guard.ok) return failed(guard.message);
  const resourceId = textField(data, "resourceId");
  const reason = textField(data, "reason");
  const details = textField(data, "details").slice(0, 500);
  if (!isGuestId(resourceId) || !["BROKEN", "WRONG_ITEM", "OTHER"].includes(reason)) return failed("Choose a report reason.");
  const [resource] = await db.select({ id: learningResources.id }).from(learningResources).where(and(
    eq(learningResources.id, resourceId),
    eq(learningResources.verificationStatus, "VERIFIED"),
  )).limit(1);
  if (!resource) return failed("This resource is no longer available.");
  try {
    const [inserted] = await db.insert(resourceLinkReports).values({
      resourceId,
      reporterId: guard.user.id,
      reason,
      details,
    }).onConflictDoNothing().returning({ id: resourceLinkReports.id });
    if (!inserted) return succeeded("Your report is already with library staff.");
    revalidatePath("/admin/resource-reports");
    return succeeded("Thanks. Library staff will check this resource.");
  } catch {
    return failed("The report could not be submitted. Try again.");
  }
}

export async function createCourseReadingList(
  _previous: LibraryFeatureActionState,
  data: FormData,
): Promise<LibraryFeatureActionState> {
  const guard = await requireAdmin();
  if (!guard.ok) return failed(guard.message);
  const courseCode = textField(data, "courseCode").toUpperCase().slice(0, 32);
  const courseName = textField(data, "courseName").slice(0, 160);
  const term = textField(data, "term").slice(0, 80);
  const title = textField(data, "title").slice(0, 255);
  const description = textField(data, "description").slice(0, 1500);
  const bookIds = [...new Set(data.getAll("bookIds").filter((value): value is string => typeof value === "string" && isGuestId(value)))].slice(0, 100);
  const resourceIds = [...new Set(data.getAll("resourceIds").filter((value): value is string => typeof value === "string" && isGuestId(value)))].slice(0, 100);
  if ([courseCode, courseName, term, title].some((value) => value.length < 2) || bookIds.length + resourceIds.length === 0 || bookIds.length + resourceIds.length > 100) {
    return failed("Complete the course details and choose at least one reading.");
  }
  const listId = randomUUID();
  try {
    await db.transaction(async (tx) => {
      const activeBooks = bookIds.length ? await tx.select({ id: books.id }).from(books).where(and(inArray(books.id, bookIds), eq(books.isActive, true))) : [];
      const verifiedResources = resourceIds.length ? await tx.select({ id: learningResources.id }).from(learningResources).where(and(inArray(learningResources.id, resourceIds), eq(learningResources.verificationStatus, "VERIFIED"))) : [];
      if (activeBooks.length !== bookIds.length || verifiedResources.length !== resourceIds.length) throw new Error("READING_NOT_AVAILABLE");
      await tx.insert(courseReadingLists).values({ id: listId, courseCode, courseName, term, title, description, createdBy: guard.user.id });
      const items = [
        ...bookIds.map((bookId, displayOrder) => ({ listId, bookId, designation: "REQUIRED", displayOrder })),
        ...resourceIds.map((resourceId, index) => ({ listId, resourceId, designation: "RECOMMENDED", displayOrder: bookIds.length + index })),
      ];
      await tx.insert(courseReadingListItems).values(items);
    });
    await logAdminAction(guard.user.id, "CREATE_COURSE_READING_LIST", listId, "COURSE_READING_LIST", { courseCode, itemCount: bookIds.length + resourceIds.length });
    revalidatePath("/admin/course-reading-lists");
    return succeeded("Draft reading list created.");
  } catch {
    return failed("The list could not be created. Check the selected readings and try again.");
  }
}

export async function publishCourseReadingList(data: FormData) {
  const guard = await requireAdmin();
  if (!guard.ok) return;
  const id = textField(data, "id");
  const action = textField(data, "action");
  if (!isGuestId(id) || !["PUBLISH", "ARCHIVE"].includes(action)) return;
  const [item] = await db.select({ id: courseReadingLists.id, status: courseReadingLists.status })
    .from(courseReadingLists).where(eq(courseReadingLists.id, id)).limit(1);
  if (!item) return;
  if (action === "PUBLISH") {
    const [total] = await db.select({ count: count() }).from(courseReadingListItems).where(eq(courseReadingListItems.listId, id));
    if (!Number(total?.count)) return;
  }
  const status = action === "PUBLISH" ? "PUBLISHED" : "ARCHIVED";
  const [updated] = await db.update(courseReadingLists).set({ status, publishedAt: action === "PUBLISH" ? new Date() : null, updatedAt: new Date() })
    .where(and(eq(courseReadingLists.id, id), eq(courseReadingLists.status, item.status))).returning({ id: courseReadingLists.id });
  if (!updated) return;
  await logAdminAction(guard.user.id, action === "PUBLISH" ? "PUBLISH_COURSE_READING_LIST" : "ARCHIVE_COURSE_READING_LIST", id, "COURSE_READING_LIST", {});
  revalidatePath("/admin/course-reading-lists");
  revalidatePath("/courses");
  revalidatePath(`/courses/${id}`);
}

export async function reviewMissingTitleRequest(data: FormData) {
  const guard = await requireAdmin();
  if (!guard.ok) return;
  const id = textField(data, "id");
  const status = textField(data, "status");
  const staffNote = textField(data, "staffNote").slice(0, 1000);
  const alternativeBookId = textField(data, "alternativeBookId");
  if (!isGuestId(id) || !["ALTERNATIVE", "ACQUIRED", "DECLINED"].includes(status)) return;
  if (status === "ALTERNATIVE" && !isGuestId(alternativeBookId)) return;
  if (status === "ALTERNATIVE") {
    const [book] = await db.select({ id: books.id }).from(books).where(and(eq(books.id, alternativeBookId), eq(books.isActive, true))).limit(1);
    if (!book) return;
  }
  const [updated] = await db.update(missingTitleRequests).set({ status, staffNote, alternativeBookId: status === "ALTERNATIVE" ? alternativeBookId : null, reviewedBy: guard.user.id, reviewedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(missingTitleRequests.id, id), sql`${missingTitleRequests.status} in ('PENDING', 'ALTERNATIVE')`)).returning({ requesterId: missingTitleRequests.requesterId });
  if (!updated) return;
  await logAdminAction(guard.user.id, "REVIEW_MISSING_TITLE_REQUEST", id, "MISSING_TITLE_REQUEST", { status });
  revalidatePath("/admin/title-requests");
  revalidatePath("/my-library");
}

export async function reviewResourceLinkReport(data: FormData) {
  const guard = await requireAdmin();
  if (!guard.ok) return;
  const id = textField(data, "id");
  const status = textField(data, "status");
  const resolution = textField(data, "resolution").slice(0, 500);
  if (!isGuestId(id) || !["RESOLVED", "DISMISSED"].includes(status) || resolution.length < 5) return;
  const now = new Date();
  const reviewedResourceId = await db.transaction(async (tx) => {
    const [report] = await tx.select({ id: resourceLinkReports.id, resourceId: resourceLinkReports.resourceId, reason: resourceLinkReports.reason })
      .from(resourceLinkReports).where(and(eq(resourceLinkReports.id, id), eq(resourceLinkReports.status, "OPEN"))).limit(1).for("update");
    if (!report) return null;
    if (status === "RESOLVED") {
      const [resource] = await tx.select({ id: learningResources.id }).from(learningResources)
        .where(eq(learningResources.id, report.resourceId)).limit(1).for("update");
      if (resource) {
        await tx.update(learningResources).set({
          verificationStatus: "QUARANTINED",
          verificationReason: `Quarantined after member report (${report.reason.toLowerCase().replaceAll("_", " ")}): ${resolution}`.slice(0, 500),
          verifiedAt: null,
          verifiedBy: null,
          updatedAt: now,
        }).where(eq(learningResources.id, resource.id));
      }
    }
    await tx.update(resourceLinkReports).set({ status, resolution, reviewedBy: guard.user.id, reviewedAt: now })
      .where(and(eq(resourceLinkReports.id, id), eq(resourceLinkReports.status, "OPEN")));
    await tx.insert(auditLogs).values({
      userId: guard.user.id,
      action: "REVIEW_RESOURCE_LINK_REPORT",
      targetId: id,
      targetType: "RESOURCE_LINK_REPORT",
      details: JSON.stringify({ status, resourceId: report.resourceId, resourceQuarantined: status === "RESOLVED" }),
    });
    return report.resourceId;
  });
  if (!reviewedResourceId) return;
  revalidatePath("/admin/resource-reports");
  revalidatePath("/admin/learning-resources");
  revalidatePath("/guest");
  revalidatePath("/resources");
  revalidatePath(`/guest/resources/${reviewedResourceId}`);
  revalidatePath(`/resources/${reviewedResourceId}`);
}
