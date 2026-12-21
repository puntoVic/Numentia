// Infraestructura de producción: los dos contenedores del ADR 0001 y Cosmos DB, a coste 0
// con las concesiones gratuitas de Azure (decisiones en el ADR 0003).
//
// La despliega el pipeline en cada push a main. A mano:
//   az deployment group create -g rg-calculo-mental -f infra/main.bicep -p imagenApi=... imagenMotor=... origenPwa=...

targetScope = 'resourceGroup'

@description('Región de todos los recursos. Por defecto, la del grupo de recursos.')
param ubicacion string = resourceGroup().location

@description('Imagen del gateway, por ejemplo ghcr.io/usuario/calculo-mental-api:<commit>.')
param imagenApi string

@description('Imagen del motor, por ejemplo ghcr.io/usuario/calculo-mental-motor:<commit>.')
param imagenMotor string

@description('Origen de la PWA que el gateway acepta por CORS, sin barra final. Por ejemplo https://calculo-mental.pages.dev.')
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

var sufijo = uniqueString(resourceGroup().id)
var nombreBaseDeDatos = 'calculo-mental'
var cosmosGratis = modoCosmos == 'gratis'

// Rol integrado de Cosmos DB «Data Contributor»: leer y escribir documentos, nada de administración.
var rolDatosCosmos = '00000000-0000-0000-0000-000000000002'

// Solo hace falta autenticarse en ghcr.io si las imágenes son privadas.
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
var secretos = imagenesPrivadas
  ? [
      {
        name: 'token-ghcr'
        value: tokenGhcr
      }
    ]
  : []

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
  name: 'cosmos-calculo-mental-${sufijo}'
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
      // Sin claves de acceso: solo identidades de Entra ID con rol de datos (la del gateway).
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

// Los contenedores (con su clave de partición) se crearán en el paso 4, cuando exista el modelo de datos.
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

// ── Container Apps ─────────────────────────────────────────────────────────────────────────

// Sin Log Analytics: no hay ingesta que pagar. Los registros se ven en directo con
// «az containerapp logs show --follow».
resource entorno 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: 'cae-calculo-mental'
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

// El nombre «motor» es también su dirección dentro del entorno: el gateway lo llama en http://motor.
resource motor 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'motor'
  location: ubicacion
  properties: {
    environmentId: entorno.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        // Solo accesible desde dentro del entorno.
        external: false
        targetPort: 8080
        transport: 'auto'
        // Por HTTP sin redirigir a HTTPS: el tráfico no sale del entorno.
        allowInsecure: true
      }
      registries: registros
      secrets: secretos
    }
    template: {
      containers: [
        {
          name: 'motor'
          image: imagenMotor
          resources: recursosContenedor
        }
      ]
      scale: escala
    }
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
          env: [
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
          ]
        }
      ]
      scale: escala
    }
  }
}

// El gateway puede leer y escribir documentos, pero solo en su base de datos.
resource accesoDatosApi 'Microsoft.DocumentDB/databaseAccounts/sqlRoleAssignments@2024-11-15' = {
  parent: cosmos
  name: guid(cosmos.id, api.id, rolDatosCosmos)
  properties: {
    roleDefinitionId: '${cosmos.id}/sqlRoleDefinitions/${rolDatosCosmos}'
    principalId: api.identity.principalId
    scope: '${cosmos.id}/dbs/${baseDeDatos.name}'
  }
}

@description('URL pública del gateway: la que usa la PWA (VITE_API_URL).')
output urlApi string = 'https://${api.properties.configuration.ingress.fqdn}'

@description('Endpoint de Cosmos DB.')
output cosmosEndpoint string = cosmos.properties.documentEndpoint
