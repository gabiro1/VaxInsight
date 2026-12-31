import { api } from "../api/client";

const REVIEWER_PAGE_SIZE = 100;

export async function loadAllReviewerAssignments(authenticatedRequest) {
  const firstPage = await authenticatedRequest((token) =>
    api.listAssignments(token, { page: 1, page_size: REVIEWER_PAGE_SIZE }),
  );
  const totalPages = Math.max(Number(firstPage?.total_pages) || 1, 1);

  if (totalPages === 1) return firstPage?.items || [];

  const remainingPages = [];
  for (let start = 2; start <= totalPages; start += 4) {
    const batch = Array.from({ length: Math.min(4, totalPages - start + 1) }, (_, index) =>
      authenticatedRequest(token =>
        api.listAssignments(token, { page: start + index, page_size: REVIEWER_PAGE_SIZE }),
      ),
    );
    remainingPages.push(...await Promise.all(batch));
  }

  return [firstPage, ...remainingPages].flatMap((page) => page?.items || []);
}
