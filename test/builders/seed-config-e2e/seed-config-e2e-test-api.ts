import { randomBytes, randomInt } from 'node:crypto';

import type { NestExpressApplication } from '@nestjs/platform-express';
import type { SeedConfig as SeedConfigRow } from '@prisma/client';
import request from 'supertest';

import { PrismaSeedConfigStore } from '../../../src/adapters/persistence/prisma-seed-config-store';
import { SeedConfig } from '../../../src/domain/seed/seed-config';
import { PrismaService } from '../../../src/frameworks/prisma/prisma.service';
import { createTestApp } from '../../create-test-app';
import {
  SeedConfigPayloadMother,
  type SeedConfigPayload,
} from './seed-config-payload-mother';

const PREFIX = 'e2e_seed_';
const PASSWORD = 's3cretPass';

type CallerRole = 'anonymous' | 'player' | 'admin';
type EndlessSeedGame = 'hexa_lines' | 'hexa_merge';

interface Account {
  readonly id: string;
  readonly token: string;
}

interface LevelEntry {
  readonly levelId: string;
  readonly config: { mode: string; value?: number };
  readonly updatedAt: string | null;
}

function uniqueName(): string {
  return `${PREFIX}${randomBytes(4).toString('hex')}`;
}

function freeOrder(): number {
  return randomInt(1_000_000, 1_001_000_000);
}

/** Testing API for the `/api/v1/seed-config/*` E2E suite. */
export class SeedConfigE2eTestAPI {
  private role: CallerRole = 'anonymous';
  private clearGameRow: EndlessSeedGame | undefined;
  private seedTwoSortLevels = false;
  private seedOneSortLevel = false;
  private app: NestExpressApplication | undefined;
  private prisma: PrismaService | undefined;
  private removedRows: SeedConfigRow[] = [];
  private actor: Account | undefined;
  private configuredLevelId: string | undefined;
  private unconfiguredLevelId: string | undefined;
  private response: request.Response | undefined;
  private secondResponse: request.Response | undefined;
  private readBackResponse: request.Response | undefined;
  private storedRows: SeedConfigRow[] | undefined;
  private concurrentStatuses: PromiseSettledResult<unknown>['status'][] = [];
  private concurrentRowCount: number | undefined;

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

  givenNoGameWideConfigFor(gameId: EndlessSeedGame): this {
    this.clearGameRow = gameId;
    return this;
  }

  givenConfiguredAndUnconfiguredSortLevelsInsertedBackwards(): this {
    this.seedTwoSortLevels = true;
    return this;
  }

  givenAnUnconfiguredSortLevel(): this {
    this.seedOneSortLevel = true;
    return this;
  }

  async whenReadingSeedConfig(gameId: string): Promise<this> {
    await this.prepare();
    this.response = await request(this.server()).get(
      `/api/v1/seed-config/${gameId}`,
    );
    return this;
  }

  async whenPuttingSeedConfig(
    path: string,
    body: SeedConfigPayload = SeedConfigPayloadMother.aRandomPayload(),
  ): Promise<this> {
    await this.prepare();
    this.response = await this.configure(
      this.actor ?? null,
      path,
      SeedConfigPayloadMother.aPayload(body),
    );
    return this;
  }

  async whenPuttingSeedConfigOnTheSortLevel(value: number): Promise<this> {
    await this.prepare();
    const levelId = this.requireUnconfiguredLevelId();
    this.response = await this.configure(
      this.actor ?? null,
      `hexa-sort?levelId=${levelId}`,
      SeedConfigPayloadMother.aFixedPayload(value),
    );
    return this;
  }

  async whenCreatingThenUpdatingLinesSeedConfig(
    fixedValue: number,
  ): Promise<this> {
    await this.prepare();
    this.response = await this.configure(
      this.actor ?? null,
      'hexa-lines',
      SeedConfigPayloadMother.aFixedPayload(fixedValue),
    );
    this.secondResponse = await this.configure(
      this.actor ?? null,
      'hexa-lines',
      SeedConfigPayloadMother.aRandomPayload(),
    );
    this.readBackResponse = await request(this.server()).get(
      '/api/v1/seed-config/hexa-lines',
    );
    this.storedRows = await this.requirePrisma().seedConfig.findMany({
      where: { gameId: 'hexa_lines', levelId: null },
    });
    return this;
  }

  async whenEightSavesOverlapOnTheSameSortLevel(): Promise<this> {
    await this.prepare();
    const admin = this.requireActor();
    const levelId = this.requireUnconfiguredLevelId();
    const store = new PrismaSeedConfigStore(this.requirePrisma());
    const saved = await Promise.allSettled(
      Array.from({ length: 8 }, (_unused, value) =>
        store.save(
          { gameId: 'hexa-sort', levelId },
          SeedConfig.create('fixed', value),
          admin.id,
        ),
      ),
    );
    this.concurrentStatuses = saved.map((result) => result.status);
    this.concurrentRowCount = await this.requirePrisma().seedConfig.count({
      where: { levelId },
    });
    return this;
  }

  thenItReturnsDefaultRandomWithNullUpdatedAt(gameId: string): this {
    const response = this.requireResponse();
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      gameId,
      config: { mode: 'random' },
      updatedAt: null,
    });
    return this;
  }

  thenSortLevelsAreListedInOrderWithConfigOrDefault(): this {
    const response = this.requireResponse();
    const configured = this.configuredLevelId;
    const unconfigured = this.unconfiguredLevelId;
    if (!configured || !unconfigured) {
      throw new Error('Expected seeded Sort levels');
    }
    expect(response.status).toBe(200);
    const { levels } = response.body as { levels: LevelEntry[] };
    const ids = levels.map((level) => level.levelId);
    expect(ids.indexOf(configured)).toBeLessThan(ids.indexOf(unconfigured));
    const byId = new Map(levels.map((level) => [level.levelId, level]));
    expect(byId.get(configured)).toMatchObject({
      config: { mode: 'fixed', value: 42 },
    });
    expect(byId.get(configured)?.updatedAt).not.toBeNull();
    expect(byId.get(unconfigured)).toEqual({
      levelId: unconfigured,
      config: { mode: 'random' },
      updatedAt: null,
    });
    return this;
  }

  thenTheGameConfigWasCreatedUpdatedAndRecordedForTheAdmin(
    fixedValue: number,
  ): this {
    const created = this.requireResponse();
    const updated = this.secondResponse;
    const read = this.readBackResponse;
    const rows = this.storedRows;
    const admin = this.requireActor();
    if (!updated || !read || !rows) {
      throw new Error('Call whenCreatingThenUpdatingLinesSeedConfig() first');
    }
    expect(created.status).toBe(200);
    expect(created.body).toMatchObject({
      gameId: 'hexa-lines',
      config: { mode: 'fixed', value: fixedValue },
    });
    expect(updated.status).toBe(200);
    expect(read.body).toEqual(updated.body);
    expect(updated.body).toMatchObject({ config: { mode: 'random' } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ updatedBy: admin.id, value: null });
    return this;
  }

  thenOnlyTheChangedSortLevelIsReturned(value: number): this {
    const response = this.requireResponse();
    const levelId = this.requireUnconfiguredLevelId();
    expect(response.status).toBe(200);
    const body = response.body as { gameId: string; levels: LevelEntry[] };
    expect(body.gameId).toBe('hexa-sort');
    expect(body.levels).toHaveLength(1);
    expect(body.levels[0]).toMatchObject({
      levelId,
      config: { mode: 'fixed', value },
    });
    expect(body.levels[0]?.updatedAt).not.toBeNull();
    return this;
  }

  thenAllConcurrentSavesSucceededAndKeptOneRow(): this {
    expect(this.concurrentStatuses).toEqual(Array(8).fill('fulfilled'));
    expect(this.concurrentRowCount).toBe(1);
    return this;
  }

  thenTheStatusIs(status: number): this {
    expect(this.requireResponse().status).toBe(status);
    return this;
  }

  thenItReportsUnknownModeOnce(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      details: [{ field: 'mode', issue: 'in' }],
    });
    return this;
  }

  thenItReturnsBadRequestWithSeedRule(message: string): this {
    const response = this.requireResponse();
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      message,
      details: [{ field: 'value', issue: 'seedValue' }],
    });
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
    await this.prisma.seedConfig.createMany({ data: this.removedRows });
    this.removedRows = [];
    await this.app.close();
    this.app = undefined;
    this.prisma = undefined;
  }

  private async prepare(): Promise<void> {
    this.app = await createTestApp();
    const prisma = this.app.get(PrismaService);
    this.prisma = prisma;
    if (this.clearGameRow !== undefined) {
      const where = { gameId: this.clearGameRow, levelId: null };
      this.removedRows.push(...(await prisma.seedConfig.findMany({ where })));
      await prisma.seedConfig.deleteMany({ where });
    }
    if (this.role === 'player') {
      this.actor = await this.register();
    } else if (this.role === 'admin') {
      this.actor = await this.registerAdmin();
    }
    if (this.seedTwoSortLevels) {
      const publisher = this.actor ?? (await this.register());
      const first = freeOrder();
      this.unconfiguredLevelId = await this.sortLevel(
        publisher,
        null,
        first + 1,
      );
      this.configuredLevelId = await this.sortLevel(
        publisher,
        { mode: 'fixed', value: 42 },
        first,
      );
    } else if (this.seedOneSortLevel) {
      const publisher = this.actor ?? (await this.registerAdmin());
      this.actor = publisher;
      this.unconfiguredLevelId = await this.sortLevel(
        publisher,
        null,
        freeOrder(),
      );
    }
  }

  private async sortLevel(
    publisher: Account,
    seed: { mode: 'fixed'; value: number } | null,
    order: number,
  ): Promise<string> {
    const prisma = this.requirePrisma();
    const level = await prisma.level.create({
      data: {
        gameId: 'hexa_sort',
        order,
        schemaVersion: 1,
        spec: {},
        publishedBy: publisher.id,
      },
    });
    if (seed !== null) {
      await prisma.seedConfig.create({
        data: {
          gameId: 'hexa_sort',
          levelId: level.id,
          mode: seed.mode,
          value: BigInt(seed.value),
          updatedBy: publisher.id,
        },
      });
    }
    return level.id;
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

  private configure(
    account: Account | null,
    path: string,
    body: object,
  ): request.Test {
    const call = request(this.server()).put(`/api/v1/seed-config/${path}`);
    return account
      ? call.set('Authorization', `Bearer ${account.token}`).send(body)
      : call.send(body);
  }

  private requireActor(): Account {
    if (!this.actor) {
      throw new Error('Expected a registered actor for this scenario');
    }
    return this.actor;
  }

  private requireUnconfiguredLevelId(): string {
    if (!this.unconfiguredLevelId) {
      throw new Error('Expected a seeded Sort level');
    }
    return this.unconfiguredLevelId;
  }

  private requireResponse(): request.Response {
    if (!this.response) {
      throw new Error('Call a when...() step before asserting');
    }
    return this.response;
  }
}
