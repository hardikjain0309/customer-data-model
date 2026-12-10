import { setupAccount, type SetupProgress } from '../mock/setup'

export type { SetupProgress }

export class AccountService {
  setup(onProgress: (progress: SetupProgress) => void): Promise<void> {
    return setupAccount(onProgress)
  }
}

export const accountService = new AccountService()
