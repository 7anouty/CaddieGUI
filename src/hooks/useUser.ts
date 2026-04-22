import { useUserContext } from '@/src/context/UserContext';

export function useUser() {
  return useUserContext();
}
