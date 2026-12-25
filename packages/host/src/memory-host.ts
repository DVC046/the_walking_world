// A profile that lives as long as the page: tests and `?fresh`.
import { newProfile, type Profile } from '@ww/shared/schemas';
import { BaseHost, type Stored } from './base';
import type { ContentSource, Loaded } from './host';

export class MemoryHost extends BaseHost {
  /** `content`: BaseHost's. */
  constructor(profile: Profile = newProfile(), content?: ContentSource) {
    super(content);
    this.profile = profile;
  }

  protected async open(): Promise<Loaded> {
    return { profile: this.profile, saved: false, problems: [] };
  }

  protected async store(): Promise<Stored> {
    return { saved: false, problem: null };
  }
}
