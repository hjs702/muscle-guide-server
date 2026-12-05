// 탐색용 분류 값. 데이터·주소에는 id를 쓰고 화면에는 label을 쓴다.

export const MUSCLE_GROUPS = [
  { id: 'chest', label: '가슴' },
  { id: 'back', label: '등' },
  { id: 'shoulders', label: '어깨' },
  { id: 'arms', label: '팔' },
  { id: 'legs', label: '하체' },
  { id: 'abs', label: '복근' },
];

export const EQUIPMENT = [
  { id: 'dumbbell', label: '덤벨' },
  { id: 'barbell', label: '바벨' },
  { id: 'machine', label: '머신' },
  { id: 'cable', label: '케이블' },
  { id: 'bodyweight', label: '맨몸' },
];

// F08 오류 제보 유형
export const REPORT_CATEGORIES = [
  { id: 'steps', label: '수행 순서·설명이 틀려요' },
  { id: 'cautions', label: '주의사항이 틀리거나 빠졌어요' },
  { id: 'media', label: '사진·영상이 설명과 달라요' },
  { id: 'equipment', label: '필요 장비 정보가 틀려요' },
  { id: 'other', label: '기타' },
];

export const REPORT_MESSAGE_MIN = 5;
export const REPORT_MESSAGE_MAX = 1000;

// 9.4 콘텐츠 상태: 작성 중 → 검토 중 → 공개 가능, 또는 비공개
export const CONTENT_STATUSES = ['draft', 'review', 'published', 'withdrawn'];

const muscleById = new Map(MUSCLE_GROUPS.map((m) => [m.id, m]));
const equipmentById = new Map(EQUIPMENT.map((e) => [e.id, e]));

export const isMuscleGroup = (id) => muscleById.has(id);
export const isEquipment = (id) => equipmentById.has(id);
export const muscleLabel = (id) => muscleById.get(id)?.label ?? '';
export const equipmentLabel = (id) => equipmentById.get(id)?.label ?? '';
