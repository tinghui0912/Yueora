/**
 * Shared score permission helpers.
 * View, edit, practice and download are separate grants. Nothing is implied:
 * being able to edit a shared score does not hand over permission to download
 * it, and being able to view one does not hand over permission to practise it.
 */
export function getPermissions(score) {
  if (!score) return {};
  const o = score.ownership;
  if (o === 'mine') {
    return { canView: true, canEdit: true, canShare: true, canDelete: true, canPractice: true, canDownload: true };
  }
  if (o === 'shared') {
    const granted = score.permissions || {};
    return {
      canView: true,
      canEdit: score.permission === 'Can edit',
      canShare: false,
      canDelete: false,
      canPractice: granted.practice === true,
      canDownload: granted.download === true,
    };
  }
  if (o === 'saved') {
    // Saving a shared score must never broaden access: permissions are inherited
    // from the share link at save time, and a missing permission means denied.
    const saved = score.savedPermission || {};
    return {
      canView: true,
      canEdit: false,
      canShare: false,
      canDelete: false,
      canPractice: saved.canPractice === true,
      canDownload: saved.canDownload === true,
    };
  }
  return {};
}
