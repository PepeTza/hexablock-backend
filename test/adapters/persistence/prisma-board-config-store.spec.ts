import { PrismaBoardConfigStoreTestAPI } from '../../builders/board-config/prisma-board-config-store-test-api';

describe('PrismaBoardConfigStore rows', () => {
  it('should_read_the_radius_and_the_save_date_when_the_row_is_valid', () => {
    // Given
    const row = new PrismaBoardConfigStoreTestAPI().givenARowWithRadius(3);

    // When
    row.whenTheRowIsRead();

    // Then
    row.thenTheBoardHasRadiusAndTheRowDate(3);
  });

  it('should_refuse_the_row_when_its_radius_is_out_of_range', () => {
    // Given: corrupt data the database does not forbid (no CHECK constraint)
    const row = new PrismaBoardConfigStoreTestAPI().givenARowWithRadius(9);

    // When
    row.whenTheRowIsRead();

    // Then
    row.thenTheRowIsRefusedWith('radius must be an integer from 2 to 6');
  });
});
