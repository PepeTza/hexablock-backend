import { SwaggerE2eTestAPI } from './builders/swagger-e2e/swagger-e2e-test-api';

describe('Swagger (e2e)', () => {
  let api: SwaggerE2eTestAPI;

  afterEach(async () => {
    await api.close();
  });

  it('should_serve_swagger_ui_when_requesting_api_docs', async () => {
    // Given
    api = new SwaggerE2eTestAPI();

    // When
    await api.whenSwaggerUiIsRequested();

    // Then
    api.thenSwaggerUiIsServed();
  });

  it('should_list_the_health_route_when_requesting_the_openapi_document', async () => {
    // Given
    api = new SwaggerE2eTestAPI();

    // When
    await api.whenTheOpenApiDocumentIsRequested();

    // Then
    api.thenTheOpenApiDocumentListsPath('/api/v1/health');
  });

  it('should_document_the_health_responses_when_requesting_the_openapi_document', async () => {
    // Given
    api = new SwaggerE2eTestAPI();

    // When
    await api.whenTheOpenApiDocumentIsRequested();

    // Then
    api.thenTheHealthResponsesAreDocumented();
  });

  it('should_document_the_login_responses_when_requesting_the_openapi_document', async () => {
    // Given
    api = new SwaggerE2eTestAPI();

    // When
    await api.whenTheOpenApiDocumentIsRequested();

    // Then
    api.thenTheLoginResponsesAreDocumented();
  });
});

describe('Swagger in production (e2e)', () => {
  let api: SwaggerE2eTestAPI;

  afterEach(async () => {
    await api.close();
  });

  it('should_not_serve_swagger_when_node_env_is_production', async () => {
    // Given
    api = new SwaggerE2eTestAPI().givenTheProductionEnvironment();

    // When
    await api.whenSwaggerEndpointsAreRequested();

    // Then
    api.thenBothSwaggerEndpointsReturnNotFound();
  });
});
