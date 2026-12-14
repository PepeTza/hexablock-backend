import { randomBytes } from 'node:crypto';

import type { NestExpressApplication } from '@nestjs/platform-express';
import type { SeedConfig as SeedConfigRow } from '@prisma/client';
import request from 'supertest';

import { PrismaService } from '../../../src/frameworks/prisma/prisma.service';
import { createTestApp } from '../../create-test-app';
import { FitLevelSpecMother } from '../fit-level-spec/fit-level-spec-mother';
import { SortLevelSpecMother } from '../sort-level-spec/sort-level-spec-mother';
import {
  LevelPublishPayloadMother,
  type LevelPublishPayload,
} from './level-publish-payload-mother';

const PREFIX = 'e2e_lvl_';
const PASSWORD = 's3cretPass';

type CallerRole = 'anonymous' | 'player' | 'admin';

interface Account {
  readonly id: string;
  readonly token: string;
}

interface LevelBody {
  readonly id: string;
  readonly gameId: string;
  readonly order: number;
  readonly schemaVersion: number;
  readonly spec: unknown;
  readonly publishedAt: string;
}

function uniqueName(): string {
  return `${PREFIX}${randomBytes(4).toString('hex')}`;
}

/** Testing API for the `/api/v1/levels/*` E2E suite. */
export class LevelsE2eTestAPI {
  private role: CallerRole = 'anonymous';
  private prePublishedSortCount = 0;
  private app: NestExpressApplication | undefined;
  private prisma: PrismaService | undefined;
  private actor: Account | undefined;
  private prePublished: LevelBody[] = [];
  private response: request.Response | undefined;
  private concurrentResponses: request.Response[] = [];
  private storedSeed: SeedConfigRow | null = null;
  private publishedByActorCount: number | undefined;

  givenAnAnonymousCaller(): this {
    this.role = 'anonymous';
    return this;
  }

  givenAPlayer(): this {
    this.role = 'player';
    return this;
  }

  givenAnAdmin(): this {
    this.role = 'admin';
    return this;
  }

  givenPublishedSortLevels(count: number): this {
    this.prePublishedSortCount = count;
    return this;
  }

  async whenPublishing(
    gameId: string,
    body: LevelPublishPayload = LevelPublishPayloadMother.aValidSortPublishBody(),
  ): Promise<this> {
    await this.prepare();
    this.response = await this.publish(this.actor ?? null, gameId, body);
    const prisma = this.requirePrisma();
    if (this.response.status === 201) {
      const level = this.response.body as LevelBody;
      this.storedSeed = await prisma.seedConfig.findFirst({
        where: { levelId: level.id },
      });
    }
    if (this.actor) {
      this.publishedByActorCount = await prisma.level.count({
        where: { publishedBy: this.actor.id },
      });
    }
    return this;
  }

  async whenPublishingFiveSortLevelsConcurrently(): Promise<this> {
    await this.prepare();
    const validBody = LevelPublishPayloadMother.aValidSortPublishBody();
    this.concurrentResponses = await Promise.all(
      Array.from({ length: 5 }, () =>
        this.publish(this.actor ?? null, 'hexa-sort', validBody),
      ),
    );
    return this;
  }

  async whenListingSortLevelsAfterTheFirstPublished(): Promise<this> {
    await this.prepare();
    const firstOrder = this.prePublished[0]?.order ?? 0;
    this.response = await request(this.server()).get(
      `/api/v1/levels/hexa-sort?after=${firstOrder}`,
    );
    return this;
  }

  async whenListing(url: string): Promise<this> {
    await this.prepare();
    this.response = await request(this.server()).get(url);
    return this;
  }

  thenTheSortLevelWasPublishedWithFixedSeed(seedValue: bigint): this {
    const response = this.requireResponse();
    expect(response.status).toBe(201);
    const level = response.body as LevelBody;
    expect(level).toMatchObject({
      gameId: 'hexa-sort',
      schemaVersion: 1,
      spec: SortLevelSpecMother.contractExample(),
    });
    expect(Number.isInteger(level.order)).toBe(true);
    expect(Number.isNaN(Date.parse(level.publishedAt))).toBe(false);
    expect(this.storedSeed).toMatchObject({ mode: 'fixed', value: seedValue });
    return this;
  }

  thenTheSortLevelWasPublishedWithRandomSeed(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(201);
    expect(this.storedSeed).toMatchObject({ mode: 'random', value: null });
    return this;
  }

  thenTheFitLevelWasPublished(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(201);
    expect(response.body as LevelBody).toMatchObject({
      gameId: 'hexa-fit',
      schemaVersion: 1,
      spec: FitLevelSpecMother.contractExample(),
    });
    return this;
  }

  thenTheStatusIs(status: number): this {
    expect(this.requireResponse().status).toBe(status);
    return this;
  }

  thenItReturnsError(status: number, message: string): this {
    const response = this.requireResponse();
    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ message });
    return this;
  }

  thenNoLevelWasStoredForTheAdmin(): this {
    expect(this.publishedByActorCount).toBe(0);
    return this;
  }

  thenAllFiveReceivedDistinctConsecutiveOrders(): this {
    expect(this.concurrentResponses.map((response) => response.status)).toEqual(
      Array(5).fill(201),
    );
    const orders = this.concurrentResponses
      .map((response) => (response.body as LevelBody).order)
      .sort((a, b) => a - b);
    const first = orders[0] ?? 0;
    expect(orders).toEqual([first, first + 1, first + 2, first + 3, first + 4]);
    return this;
  }

  thenItListsTheRemainingPublishedLevelsInOrder(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(200);
    const { levels } = response.body as { levels: LevelBody[] };
    expect(levels.map((found) => found.id)).toEqual(
      this.prePublished.slice(1).map((level) => level.id),
    );
    expect(levels[0]).toEqual(this.prePublished[1]);
    return this;
  }

  thenItListsThePublishedLevelSortedByOrder(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(200);
    const { levels } = response.body as { levels: LevelBody[] };
    const created = this.prePublished[0];
    if (!created) {
      throw new Error('Expected a pre-published level');
    }
    expect(levels.map((found) => found.id)).toContain(created.id);
    const orders = levels.map((found) => found.order);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    return this;
  }

  async close(): Promise<void> {
    if (!this.app || !this.prisma) {
      return;
    }
    const byPrefix = { username: { startsWith: PREFIX } };
    await this.prisma.seedConfig.deleteMany({ where: { updater: byPrefix } });
    await this.prisma.level.deleteMany({ where: { publisher: byPrefix } });
    await this.prisma.user.deleteMany({ where: byPrefix });
    await this.app.close();
    this.app = undefined;
    this.prisma = undefined;
  }

  private async prepare(): Promise<void> {
    this.app = await createTestApp();
    this.prisma = this.app.get(PrismaService);
    if (this.role === 'player') {
      this.actor = await this.register();
    } else if (this.role === 'admin') {
      this.actor = await this.registerAdmin();
    }
    if (this.prePublishedSortCount > 0) {
      const publisher = this.actor ?? (await this.registerAdmin());
      const validBody = LevelPublishPayloadMother.aValidSortPublishBody();
      this.prePublished = [];
      for (let i = 0; i < this.prePublishedSortCount; i++) {
        const res = await this.publish(publisher, 'hexa-sort', validBody);
        this.prePublished.push(res.body as LevelBody);
      }
    }
  }

  private server(): ReturnType<NestExpressApplication['getHttpServer']> {
    if (!this.app) {
      throw new Error('The test app did not start');
    }
    return this.app.getHttpServer();
  }

  private requirePrisma(): PrismaService {
    if (!this.prisma) {
      throw new Error('The test app did not start');
    }
    return this.prisma;
  }

  private async register(): Promise<Account> {
    const response = await request(this.server())
      .post('/api/v1/auth/register')
      .send({ username: uniqueName(), password: PASSWORD })
      .expect(201);
    const body = response.body as { accessToken: string; user: { id: string } };
    return { id: body.user.id, token: body.accessToken };
  }

  /** An admin: there is no endpoint to promote users (#36), so set the row. */
  private async registerAdmin(): Promise<Account> {
    const username = uniqueName();
    await request(this.server())
      .post('/api/v1/auth/register')
      .send({ username, password: PASSWORD })
      .expect(201);
    await this.requirePrisma().user.update({
      where: { username },
      data: { role: 'admin' },
    });
    const response = await request(this.server())
      .post('/api/v1/auth/login')
      .send({ username, password: PASSWORD })
      .expect(200);
    const body = response.body as { accessToken: string; user: { id: string } };
    return { id: body.user.id, token: body.accessToken };
  }

  private publish(
    account: Account | null,
    gameId: string,
    body: object,
  ): request.Test {
    const call = request(this.server()).post(`/api/v1/levels/${gameId}`);
    return account
      ? call.set('Authorization', `Bearer ${account.token}`).send(body)
      : call.send(body);
  }

  private requireResponse(): request.Response {
    if (!this.response) {
      throw new Error('Call a when...() step before asserting');
    }
    return this.response;
  }
}
