<#
.SYNOPSIS
    Prepara Azure, una sola vez, para que GitHub Actions pueda desplegar. Ver docs/arquitectura/despliegue.md.

.DESCRIPTION
    0. Comprueba que la suscripción activa es la que indicas, para no crear nada en otra por error.
    1. Registra en la suscripción los proveedores que usa la infraestructura.
    2. Avisa si el nivel gratuito de Cosmos DB ya está ocupado en esta suscripción.
    3. Crea el grupo de recursos.
    4. Crea una identidad administrada para GitHub con credencial federada (OIDC): GitHub entra en
       Azure sin contraseñas, y solo desde el entorno «PROD» de este repositorio.
    5. Le da el rol Contributor solo sobre ese grupo de recursos.
    Al final muestra los valores que hay que copiar en GitHub.
    Se puede ejecutar varias veces: lo que ya existe se deja como está.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File infra/preparar-azure.ps1 -Suscripcion "<nombre o id>" -Ubicacion mexicocentral
#>
param(
    [Parameter(Mandatory)] [string] $Suscripcion,
    [Parameter(Mandatory)] [string] $Ubicacion,
    [string] $GrupoRecursos = 'rg-numentia',
    [string] $Repositorio = 'puntoVic/Numentia',
    [string] $Entorno = 'PROD'
)

$ErrorActionPreference = 'Stop'
$nombreIdentidad = 'id-github-despliegue'

function Invoke-AzCli {
    # az es un programa externo: PowerShell no se detiene solo si falla, hay que mirar el código de salida.
    $salida = & az @args
    if ($LASTEXITCODE -ne 0) {
        throw "Falló: az $($args -join ' ')"
    }
    return $salida
}

$cuenta = Invoke-AzCli account show --output json | Out-String | ConvertFrom-Json
Write-Host "Suscripción: $($cuenta.name) ($($cuenta.id))" -ForegroundColor Cyan
if ($Suscripcion -notin $cuenta.id, $cuenta.name) {
    throw "La suscripción activa es '$($cuenta.name)', no '$Suscripcion'. No se ha creado nada."
}

# En los repositorios creados desde el 15 de julio de 2026, GitHub se identifica ante Azure con el nombre y
# además con los números del propietario y del repositorio. Si no coinciden exactamente, Azure lo rechaza.
$repo = Invoke-RestMethod "https://api.github.com/repos/$Repositorio"
$propietario, $nombreRepo = $repo.full_name -split '/'
$sujeto = "repo:$propietario@$($repo.owner.id)/$nombreRepo@$($repo.id):environment:$Entorno"

Write-Host '1/5 Registrando los proveedores de la infraestructura (puede tardar unos minutos)...'
# Aquí y no en el pipeline: GitHub solo tiene permisos sobre el grupo de recursos, no sobre la suscripción.
foreach ($proveedor in 'Microsoft.App', 'Microsoft.DocumentDB', 'Microsoft.ManagedIdentity') {
    Invoke-AzCli provider register --namespace $proveedor --wait --output none
}

Write-Host '2/5 Comprobando el nivel gratuito de Cosmos DB...'
$cuentaGratuita = Invoke-AzCli cosmosdb list --query '[?enableFreeTier].name' --output tsv
if ($cuentaGratuita) {
    Write-Warning "El nivel gratuito de Cosmos DB ya lo usa '$cuentaGratuita' en esta suscripción. Crea en GitHub la variable COSMOS_MODO con el valor serverless."
}

Write-Host "3/5 Creando el grupo de recursos $GrupoRecursos en $Ubicacion..."
Invoke-AzCli group create --name $GrupoRecursos --location $Ubicacion --output none

Write-Host "4/5 Creando la identidad $nombreIdentidad y su credencial federada para GitHub..."
$identidad = Invoke-AzCli identity create --resource-group $GrupoRecursos --name $nombreIdentidad --output json |
    Out-String | ConvertFrom-Json
Invoke-AzCli identity federated-credential create `
    --resource-group $GrupoRecursos `
    --identity-name $nombreIdentidad `
    --name "github-$Entorno" `
    --issuer 'https://token.actions.githubusercontent.com' `
    --subject $sujeto `
    --audiences 'api://AzureADTokenExchange' `
    --output none

Write-Host '5/5 Dando a la identidad el rol Contributor sobre el grupo de recursos...'
$ambito = Invoke-AzCli group show --name $GrupoRecursos --query id --output tsv
$conRol = Invoke-AzCli role assignment list --scope $ambito --role Contributor --query '[].principalId' --output tsv
if ($conRol -notcontains $identidad.principalId) {
    # Con el id de objeto y el tipo no hace falta consultar Entra ID, que tarda en ver la identidad recién creada.
    Invoke-AzCli role assignment create `
        --assignee-object-id $identidad.principalId `
        --assignee-principal-type ServicePrincipal `
        --role Contributor `
        --scope $ambito `
        --output none
}

Write-Host ''
Write-Host "Listo. Copia estos valores en GitHub: Settings > Environments > $Entorno > Environment variables" -ForegroundColor Green
[ordered]@{
    AZURE_CLIENT_ID       = $identidad.clientId
    AZURE_TENANT_ID       = $identidad.tenantId
    AZURE_SUBSCRIPTION_ID = $cuenta.id
    AZURE_GRUPO_RECURSOS  = $GrupoRecursos
} | Format-Table -AutoSize -HideTableHeaders
