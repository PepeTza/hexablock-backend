import { randomBytes } from 'node:crypto';

import type { NestExpressApplication } from '@nestjs/platform-express';
import type { BoardConfig as BoardConfigRow } from '@prisma/client';
import request from 'supertest';

import { PrismaService } from '../../../src/frameworks/prisma/prisma.service';
import { createTestApp } from '../../create-test-app';
import {
  BoardConfigPayloadMother,
  type BoardConfigPayload,
} from './board-config-payload-mother';

const PREFIX = 'e2e_board_';
const PASSWORD = 's3cretPass';
const RADIUS_RULE = 'radius must be an integer from 2 to 6';

type CallerRole = 'anonymous' | 'player' | 'admin';

interface Account {
  readonly id: string;
  readonly token: string;
}

function uniqueName(): string {
  return `${PREFIX}${randomBytes(4).toString('hex')}`;
}

/** Testing API for the `/api/v1/board-config/*` E2E suite. */
export class BoardConfigE2eTestAPI {
  private role: CallerRole = 'anonymous';
  private app: NestExpressApplication | undefined;
  private prisma: PrismaService | undefined;
  private removedRows: BoardConfigRow[] = [];
  private actor: Account | undefined;
  private response: request.Response | undefined;
  private secondResponse: request.Response | undefined;
  private readBackResponse: request.Response | undefined;
  private storedRows: BoardConfigRow[] | undefined;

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

  async whenReadingBoardConfig(gameId: string): Promise<this> {
    await this.prepare();
    this.response = await request(this.server()).get(
      `/api/v1/board-config/${gameId}`,
    );
    return this;
  }

  async whenPuttingBoardConfig(
    gameId: string,
    body: BoardConfigPayload = BoardConfigPayloadMother.aValidRadius(3),
  ): Promise<this> {
    await this.prepare();
    this.response = await this.configure(
      this.actor ?? null,
      gameId,
      BoardConfigPayloadMother.anInvalidPayload(body),
    );
    return this;
  }

  async whenCreatingThenUpdatingMergeBoard(
    initialRadius: number,
    updatedRadius: number,
  ): Promise<this> {
    await this.prepare();
    this.response = await this.configure(
      this.actor ?? null,
      'hexa-merge',
      BoardConfigPayloadMother.aValidRadius(initialRadius),
    );
    this.secondResponse = await this.configure(
      this.actor ?? null,
      'hexa-merge',
      BoardConfigPayloadMother.aValidRadius(updatedRadius),
    );
    this.readBackResponse = await request(this.server()).get(
      '/api/v1/board-config/hexa-merge',
    );
    this.storedRows = await this.requirePrisma().boardConfig.findMany({
      where: { gameId: 'hexa_merge' },
    });
    return this;
  }

  thenItReturnsDefaultMergeRadiusWithNullUpdatedAt(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      gameId: 'hexa-merge',
      config: { radius: 2 },
      updatedAt: null,
    });
    return this;
  }

  thenTheBoardWasCreatedUpdatedAndRecordedForTheAdmin(
    initialRadius: number,
    updatedRadius: number,
  ): this {
    const created = this.requireResponse();
    const updated = this.secondResponse;
    const read = this.readBackResponse;
    const rows = this.storedRows;
    if (!updated || !read || !rows || !this.actor) {
      throw new Error('Call whenCreatingThenUpdatingMergeBoard() first');
    }
    expect(created.status).toBe(200);
    expect(created.body).toMatchObject({
      gameId: 'hexa-merge',
      config: { radius: initialRadius },
    });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({ config: { radius: updatedRadius } });
    expect((updated.body as { updatedAt: string | null }).updatedAt).not.toBe(
      null,
    );
    expect(read.body).toEqual(updated.body);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      radius: updatedRadius,
      updatedBy: this.actor.id,
    });
    return this;
  }

  thenTheStatusIs(status: number): this {
    expect(this.requireResponse().status).toBe(status);
    return this;
  }

  thenItReturnsBadRequestWithTheRadiusRule(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      message: RADIUS_RULE,
      details: [{ field: 'radius', issue: 'boardRadius' }],
    });
    return this;
  }

  async close(): Promise<void> {
    if (!this.app || !this.prisma) {
      return;
    }
    const byPrefix = { username: { startsWith: PREFIX } };
    await this.prisma.boardConfig.deleteMany({ where: { updater: byPrefix } });
    await this.prisma.user.deleteMany({ where: byPrefix });
    await this.prisma.boardConfig.createMany({ data: this.removedRows });
    this.removedRows = [];
    await this.app.close();
    this.app = undefined;
    this.prisma = undefined;
  }

  private async prepare(): Promise<void> {
    this.app = await createTestApp();
    const prisma = this.app.get(PrismaService);
    this.prisma = prisma;
    const where = { gameId: 'hexa_merge' } as const;
    this.removedRows = await prisma.boardConfig.findMany({ where });
    await prisma.boardConfig.deleteMany({ where });
    if (this.role === 'player') {
      this.actor = await this.register();
    } else if (this.role === 'admin') {
      this.actor = await this.registerAdmin();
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
    gameId: string,
    body: object,
  ): request.Test {
    const call = request(this.server()).put(`/api/v1/board-config/${gameId}`);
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
