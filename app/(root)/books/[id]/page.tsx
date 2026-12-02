import { notFound, redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/database/drizzle";
import {
  bookReviews,
  books,
  borrowRecords,
} from "@/database/schema";
import BookOverview from "@/components/BookOverview";
import BookDetailContent from "@/components/BookDetailContent";
import CitationActions from "@/components/CitationActions";
import SaveTitleForm from "@/components/SaveTitleForm";
import { getSession } from "@/lib/session";

/**
 * Use Node.js runtime for DB access.
 */
export const runtime = "nodejs";

/**
 * Book detail page that hydrates overview, reviews, and borrow state.
 */
const Page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const session = await getSession();

  if (!session?.user?.id) {
    redirect("/sign-in");
  }
  const userId = session.user.id;

  const { id } = await params;

  const [book, rawReviewRows, rawUserBorrows] = await Promise.all([
    db
      .select()
      .from(books)
      .where(eq(books.id, id))
      .limit(1)
      .then((rows) => rows[0]),
    db
      .select({
        id: bookReviews.id,
        rating: bookReviews.rating,
        comment: bookReviews.comment,
        createdAt: bookReviews.createdAt,
        updatedAt: bookReviews.updatedAt,
        userId: bookReviews.userId,
      })
      .from(bookReviews)
      .where(eq(bookReviews.bookId, id))
      .orderBy(desc(bookReviews.createdAt)),
    db
      .select({
        id: borrowRecords.id,
        userId: borrowRecords.userId,
        bookId: borrowRecords.bookId,
        borrowDate: borrowRecords.borrowDate,
        dueDate: borrowRecords.dueDate,
        returnDate: borrowRecords.returnDate,
        status: borrowRecords.status,
        borrowedBy: borrowRecords.borrowedBy,
        returnedBy: borrowRecords.returnedBy,
        fineAmount: borrowRecords.fineAmount,
        notes: borrowRecords.notes,
        renewalCount: borrowRecords.renewalCount,
        lastReminderSent: borrowRecords.lastReminderSent,
        updatedAt: borrowRecords.updatedAt,
        updatedBy: borrowRecords.updatedBy,
        createdAt: borrowRecords.createdAt,
      })
      .from(borrowRecords)
      .where(
        and(
          eq(borrowRecords.userId, userId),
          eq(borrowRecords.bookId, id)
        )
      )
      .orderBy(desc(borrowRecords.createdAt)),
  ]);

  if (!book) {
    notFound();
  }

  const reviewRows = rawReviewRows.map(({ userId: reviewUserId, ...review }) => {
    const isOwner = reviewUserId === userId;

    return {
      ...review,
      userFullName: isOwner ? "You" : "Verified reader",
      isOwner,
    };
  });

  // Normalize date/fine fields for client consumption.
  const initialUserBorrows = rawUserBorrows.map((record) => ({
    id: record.id,
    userId: record.userId,
    bookId: record.bookId,
    borrowDate: record.borrowDate,
    dueDate: record.dueDate ? String(record.dueDate) : null,
    returnDate: record.returnDate ? String(record.returnDate) : null,
    status: record.status,
    borrowedBy: record.borrowedBy,
    returnedBy: record.returnedBy,
    fineAmount: record.fineAmount ? String(record.fineAmount) : "0.00",
    notes: record.notes,
    renewalCount: record.renewalCount,
    lastReminderSent: record.lastReminderSent,
    updatedAt: record.updatedAt,
    updatedBy: record.updatedBy,
    createdAt: record.createdAt,
  }));

  const hasExistingReview = reviewRows.some((review) => review.isOwner);
  const hasReturnedBorrow = rawUserBorrows.some(
    (record) => record.status === "RETURNED"
  );
  const isCurrentlyBorrowed = rawUserBorrows.some(
    (record) => record.status === "BORROWED"
  );
  const canReview = hasReturnedBorrow && !hasExistingReview;

  const initialReviewEligibility = {
    success: true,
    canReview,
    hasExistingReview,
    isCurrentlyBorrowed,
    reason: hasExistingReview
      ? "You have already reviewed this book"
      : !hasReturnedBorrow
        ? "You must have borrowed this book to review it"
        : "You can review this book",
  };

  return (
    <section className="space-y-8 sm:space-y-10">
      <BookOverview
        {...(book as Book)}
        userId={userId}
        isDetailPage={true}
        initialUserBorrows={initialUserBorrows}
        initialReviewEligibility={initialReviewEligibility}
      />

      <BookDetailContent
        bookId={id}
        initialBook={book as Book}
        initialReviews={reviewRows}
      />
      <section aria-label="Book study tools" className="border-t border-[var(--mundia-line)] pt-5">
        <CitationActions record={{ title: book.title, author: book.author, year: book.publicationYear, publisher: book.publisher, isbn: book.isbn ?? undefined }} />
        <SaveTitleForm id={book.id} kind="book" />
      </section>
    </section>
  );
};

export default Page;
