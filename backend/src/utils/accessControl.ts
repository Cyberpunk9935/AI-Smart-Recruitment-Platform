import prisma from '@config/prisma';

const STAFF_ROLES = new Set(['HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN']);

export function isStaffRole(role?: string | null): boolean {
  return Boolean(role && STAFF_ROLES.has(role));
}

export async function getAssignedCandidateIdsForInterviewer(
  interviewerId: string
): Promise<string[]> {
  const interviews = await prisma.interview.findMany({
    where: { interviewerId },
    select: { candidateId: true },
  });
  return Array.from(new Set(interviews.map((i) => i.candidateId)));
}

export async function isInterviewerAssignedToCandidate(
  interviewerId: string,
  candidateId: string
): Promise<boolean> {
  const match = await prisma.interview.findFirst({
    where: { interviewerId, candidateId },
    select: { id: true },
  });
  return Boolean(match);
}
