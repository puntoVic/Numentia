// Infraestructura de producción: el contenedor de la API (ADR 0006) y Cosmos DB, a coste 0
// con las concesiones gratuitas de Azure (decisiones en el ADR 0003).
//
// La despliega el pipeline en cada push a main. A mano:
//   az deployment group create -g rg-numentia -f infra/main.bicep -p imagenApi=... origenPwa=...

targetScope = 'resourceGroup'

@description('Región de todos los recursos. Por defecto, la del grupo de recursos.')
param ubicacion string = resourceGroup().location

@description('Imagen de la API, por ejemplo ghcr.io/usuario/numentia-api:<commit>.')
param imagenApi string

@description('Origen de la PWA que la API acepta por CORS, sin barra final. Por ejemplo https://numentia.pages.dev.')
param origenPwa string

@description('gratis: nivel gratuito (solo una cuenta por suscripción, 1000 RU/s). serverless: pago por uso, para cuando el nivel gratuito ya está ocupado. No se puede cambiar después de crear la cuenta.')
@allowed([
  'gratis'
  'serverless'
])
param modoCosmos string = 'gratis'

@description('Usuario de GitHub para descargar las imágenes de ghcr.io si son privadas. Vacío si son públicas.')
param usuarioGhcr string = ''

@description('Token de GitHub de solo lectura (read:packages) para imágenes privadas. Vacío si son públicas.')
@secure()
param tokenGhcr string = ''

@description('Enciende las cuentas de los padres (ADR 0016). Mientras sea false no se crea nada suyo y sus rutas no existen.')
param cuentasActivas bool = false

@description('Protege los códigos que se mandan por correo: al menos 32 caracteres al azar. Solo hace falta con las cuentas activas.')
@secure()
param claveCodigos string = ''

@description('Endpoint de Azure Communication Services, que manda los correos. Solo hace falta con las cuentas activas.')
param endpointCorreo string = ''

@description('Dirección que firma los correos. Solo hace falta con las cuentas activas.')
param remitenteCorreo string = ''

var sufijo = uniqueString(resourceGroup().id)
var nombreBaseDeDatos = 'numentia'
var nombreContenedorCuentas = 'cuentas'
var cosmosGratis = modoCosmos == 'gratis'

// Rol integrado de Cosmos DB «Data Contributor»: leer y escribir documentos, nada de administración.
var rolDatosCosmos = '00000000-0000-0000-0000-000000000002'

// Solo hace falta autenticarse en ghcr.io si la imagen es privada.
var imagenesPrivadas = !empty(tokenGhcr)
var registros = imagenesPrivadas
  ? [
      {
        server: 'ghcr.io'
        username: usuarioGhcr
        passwordSecretRef: 'token-ghcr'
      }
    ]
  : []
var secretos = concat(
  imagenesPrivadas
    ? [
        {
          name: 'token-ghcr'
          value: tokenGhcr
        }
      ]
    : [],
  cuentasActivas
    ? [
        {
          name: 'clave-codigos'
          value: claveCodigos
        }
      ]
    : []
)

// Lo mínimo para un niño jugando: 0,25 vCPU y 0,5 GiB por réplica.
var recursosContenedor = {
  cpu: json('0.25')
  memory: '0.5Gi'
}

// Escala a cero cuando nadie juega (la concesión gratuita no daría para una réplica siempre encendida)
// y como mucho una réplica, que también pone techo al gasto.
var escala = {
  minReplicas: 0
  maxReplicas: 1
}

// ── Cosmos DB ──────────────────────────────────────────────────────────────────────────────

resource cosmos 'Microsoft.DocumentDB/databaseAccounts@2024-11-15' = {
  name: 'cosmos-numentia-${sufijo}'
  location: ubicacion
  kind: 'GlobalDocumentDB'
  properties: union(
    {
      databaseAccountOfferType: 'Standard'
      locations: [
        {
          locationName: ubicacion
          failoverPriority: 0
          isZoneRedundant: false
        }
      ]
      consistencyPolicy: {
        defaultConsistencyLevel: 'Session'
      }
      // Sin claves de acceso: solo identidades de Entra ID con rol de datos (la de la API).
      disableLocalAuth: true
    },
    cosmosGratis
      ? {
          enableFreeTier: true
          // Tope de la cuenta: nunca más RU/s de las que cubre el nivel gratuito.
          capacity: {
            totalThroughputLimit: 1000
          }
        }
      : {
          capabilities: [
            {
              name: 'EnableServerless'
            }
          ]
        }
  )
}

resource baseDeDatos 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases@2024-11-15' = {
  parent: cosmos
  name: nombreBaseDeDatos
  properties: {
    resource: {
      id: nombreBaseDeDatos
    }
    // Rendimiento compartido por todos los contenedores, dentro de lo gratuito. En serverless no se fija.
    options: cosmosGratis
      ? {
          throughput: 1000
        }
      : {}
  }
}

// Todo lo de una familia va junto: su clave de partición es la familia (ADR 0016).
resource contenedorCuentas 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-11-15' = if (cuentasActivas) {
  parent: baseDeDatos
  name: nombreContenedorCuentas
  properties: {
    resource: {
      id: nombreContenedorCuentas
      partitionKey: {
        paths: [
          '/familia'
        ]
        kind: 'Hash'
      }
      // Nada caduca por defecto; los códigos y las sesiones dicen cada uno cuánto duran, y se borran solos.
      defaultTtl: -1
      // Se busca por el id, y una vez al día por la última vez que se usó cada cuenta: no se paga por ordenar lo demás.
      indexingPolicy: {
        indexingMode: 'consistent'
        includedPaths: [
          {
            path: '/vistaEn/?'
          }
        ]
        excludedPaths: [
          {
            path: '/*'
          }
        ]
      }
    }
  }
}

// ── Container Apps ─────────────────────────────────────────────────────────────────────────

// Sin Log Analytics: no hay ingesta que pagar. Los registros se ven en directo con
// «az containerapp logs show --follow».
resource entorno 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: 'cae-numentia'
  location: ubicacion
  properties: {
    workloadProfiles: [
      {
        name: 'Consumption'
        workloadProfileType: 'Consumption'
      }
    ]
  }
}

resource api 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'api'
  location: ubicacion
  // Identidad propia para entrar en Cosmos DB sin claves.
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    environmentId: entorno.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: 8080
        transport: 'auto'
        allowInsecure: false
      }
      registries: registros
      secrets: secretos
    }
    template: {
      containers: [
        {
          name: 'api'
          image: imagenApi
          resources: recursosContenedor
          env: concat(
            [
              {
                name: 'CosmosDb__Endpoint'
                value: cosmos.properties.documentEndpoint
              }
              {
                name: 'CosmosDb__BaseDeDatos'
                value: nombreBaseDeDatos
              }
              {
                name: 'Cors__OrigenesPermitidos__0'
                value: origenPwa
              }
            ],
            cuentasActivas
              ? [
                  {
                    name: 'Cuentas__Activas'
                    value: 'true'
                  }
                  {
                    name: 'Cuentas__ClaveCodigos'
                    secretRef: 'clave-codigos'
                  }
                  {
                    name: 'Cuentas__EndpointCorreo'
                    value: endpointCorreo
                  }
                  {
                    name: 'Cuentas__Remitente'
                    value: remitenteCorreo
                  }
                  {
                    name: 'CosmosDb__ContenedorCuentas'
                    value: nombreContenedorCuentas
                  }
                ]
              : []
          )
        }
      ]
      scale: escala
    }
  }
}

// La API puede leer y escribir documentos, pero solo en su base de datos.
resource accesoDatosApi 'Microsoft.DocumentDB/databaseAccounts/sqlRoleAssignments@2024-11-15' = {
  parent: cosmos
  name: guid(cosmos.id, api.id, rolDatosCosmos)
  properties: {
    roleDefinitionId: '${cosmos.id}/sqlRoleDefinitions/${rolDatosCosmos}'
    principalId: api.identity.principalId
    scope: '${cosmos.id}/dbs/${baseDeDatos.name}'
  }
}

@description('URL pública de la API: la que usa la PWA (VITE_API_URL).')
output urlApi string = 'https://${api.properties.configuration.ingress.fqdn}'

@description('Endpoint de Cosmos DB.')
output cosmosEndpoint string = cosmos.properties.documentEndpoint
