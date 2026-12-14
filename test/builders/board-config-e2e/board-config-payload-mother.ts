export interface BoardConfigPayload {
  radius?: unknown;
}

/**
 * Object Mother for Board Config E2E request payloads. Can build deliberately
 * malformed bodies because rejecting invalid radii is part of the API contract.
 */
export class BoardConfigPayloadMother {
  static aValidRadius(radius = 3): BoardConfigPayload {
    return BoardConfigPayloadMother.build({ radius });
  }

  static anInvalidPayload(body: BoardConfigPayload): BoardConfigPayload {
    return BoardConfigPayloadMother.build(body);
  }

  private static build(data: BoardConfigPayload): BoardConfigPayload {
    return { ...data };
  }
}
