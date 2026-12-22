using System.Text.Json;
using Azure.Identity;
using CalculoMental.Infrastructure.Persistencia;
using Microsoft.Azure.Cosmos;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace CalculoMental.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<CosmosDbOpciones>()
            .Bind(configuration.GetSection(CosmosDbOpciones.Seccion));

        // CosmosClient es thread-safe y caro de crear: una única instancia para toda la app.
        // Se construye en el primer uso, así el host arranca aunque Cosmos aún no esté configurado.
        services.AddSingleton(sp =>
        {
            var opciones = sp.GetRequiredService<IOptions<CosmosDbOpciones>>().Value;

            var clientOptions = new CosmosClientOptions
            {
                ApplicationName = "Numentia",
                // Gateway (HTTPS 443): menos conexiones abiertas; encaja con un contenedor que escala a cero
                // y es el modo que requiere el emulador en Docker.
                ConnectionMode = ConnectionMode.Gateway,
                UseSystemTextJsonSerializerWithOptions = new JsonSerializerOptions(JsonSerializerDefaults.Web),
            };

            if (!string.IsNullOrWhiteSpace(opciones.ConnectionString))
            {
                return new CosmosClient(opciones.ConnectionString, clientOptions);
            }

            if (!string.IsNullOrWhiteSpace(opciones.Endpoint))
            {
                return new CosmosClient(opciones.Endpoint, new DefaultAzureCredential(), clientOptions);
            }

            throw new InvalidOperationException(
                $"Configura '{CosmosDbOpciones.Seccion}:Endpoint' (Azure) o '{CosmosDbOpciones.Seccion}:ConnectionString' (emulador).");
        });

        // Aquí se registrarán los repositorios (ISesionRepositorio → CosmosSesionRepositorio).
        return services;
    }
}
