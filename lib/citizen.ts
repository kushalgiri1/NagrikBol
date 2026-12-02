export const CITIZEN_COOKIE = "nb_citizen";

export function isCitizen(complaintCitizenId: string, cookieValue: string | undefined): boolean {
  return Boolean(cookieValue) && complaintCitizenId === cookieValue;
}
