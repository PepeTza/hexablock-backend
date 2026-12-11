import {
  type LevelClient,
  PrismaLevelRepository,
} from '../../../src/adapters/persistence/prisma-level-repository';

describe('PrismaLevelRepository', () => {
  it('should_ask_only_for_levels_of_the_given_game', async () => {
    // Arrange
    const findMany = jest.fn(() => Promise.resolve([{ id: 'level-1' }]));
    const client = { level: { findMany } } as unknown as LevelClient;

    // Act
    const ids = await new PrismaLevelRepository(client).existingIds(
      'hexa-sort',
      ['level-1', 'level-2'],
    );

    // Assert
    expect(ids).toEqual(new Set(['level-1']));
    expect(findMany).toHaveBeenCalledWith({
      where: { id: { in: ['level-1', 'level-2'] }, gameId: 'hexa_sort' },
      select: { id: true },
    });
  });

  it('should_return_the_spec_of_the_level_when_it_is_a_level_of_the_game', async () => {
    // Arrange
    const spec = { radius: 2, blocked: [] };
    const findFirst = jest.fn(() => Promise.resolve({ spec }));
    const client = { level: { findFirst } } as unknown as LevelClient;

    // Act
    const found = await new PrismaLevelRepository(client).findSpec(
      'hexa-sort',
      'level-1',
    );

    // Assert
    expect(found).toEqual(spec);
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'level-1', gameId: 'hexa_sort' },
      select: { spec: true },
    });
  });

  it('should_return_null_when_the_level_is_not_a_level_of_the_game', async () => {
    // Arrange
    const findFirst = jest.fn(() => Promise.resolve(null));
    const client = { level: { findFirst } } as unknown as LevelClient;

    // Act
    const found = await new PrismaLevelRepository(client).findSpec(
      'hexa-fit',
      'level-1',
    );

    // Assert
    expect(found).toBeNull();
  });
});
