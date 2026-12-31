using System.Text.Json;
using Azure.Communication.Email;
using Azure.Identity;
using CalculoMental.Application.Cuentas;
using CalculoMental.Infrastructure.Cuentas;
using CalculoMental.Infrastructure.Persistencia;
using Microsoft.Azure.Cosmos;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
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

        return services;
    }

    /// <summary>Dónde se guardan las cuentas y quién manda los correos.</summary>
    /// <param name="enDesarrollo">
    /// Sin Azure: las cuentas viven en memoria y el código sale en la consola. Fuera de desarrollo no se permite, porque
    /// cualquiera que lea los registros podría entrar.
    /// </param>
    public static IServiceCollection AddCuentasGuardadas(this IServiceCollection services, IConfiguration configuration, bool enDesarrollo)
    {
        var cuentas = configuration.GetSection(CuentasOpciones.Seccion).Get<CuentasOpciones>() ?? new CuentasOpciones();
        var cosmos = configuration.GetSection(CosmosDbOpciones.Seccion).Get<CosmosDbOpciones>() ?? new CosmosDbOpciones();
        var hayCosmos = !string.IsNullOrWhiteSpace(cosmos.Endpoint) || !string.IsNullOrWhiteSpace(cosmos.ConnectionString);
        var hayCorreo = !string.IsNullOrWhiteSpace(cuentas.EndpointCorreo) && !string.IsNullOrWhiteSpace(cuentas.Remitente);
        if (!enDesarrollo && !(hayCosmos && hayCorreo))
        {
            throw new InvalidOperationException(
                "Con «Cuentas:Activas» hacen falta «CosmosDb:Endpoint», «Cuentas:EndpointCorreo» y «Cuentas:Remitente».");
        }

        if (hayCosmos)
        {
            services.TryAddSingleton(sp =>
                new CuentasEnCosmos(sp.GetRequiredService<CosmosClient>().GetContainer(cosmos.BaseDeDatos, cosmos.ContenedorCuentas)));
            services.TryAddSingleton<ICuentasRepositorio>(sp => sp.GetRequiredService<CuentasEnCosmos>());
            services.TryAddSingleton<ICuentasSinUsar>(sp => sp.GetRequiredService<CuentasEnCosmos>());
        }
        else
        {
            services.TryAddSingleton<CuentasEnMemoria>();
            services.TryAddSingleton<ICuentasRepositorio>(sp => sp.GetRequiredService<CuentasEnMemoria>());
            services.TryAddSingleton<ICuentasSinUsar>(sp => sp.GetRequiredService<CuentasEnMemoria>());
        }

        if (hayCorreo)
        {
            services.TryAddSingleton(_ => new EmailClient(
                new Uri(cuentas.EndpointCorreo),
                new DefaultAzureCredential(),
                // Sin reintentos: si va lleno pide esperar minutos, y la familia está mirando la pantalla. Es mejor decírselo.
                new EmailClientOptions { Retry = { MaxRetries = 0, NetworkTimeout = TimeSpan.FromSeconds(15) } }));
            services.TryAddSingleton<ICartero, CarteroDeAzure>();
        }
        else
        {
            services.TryAddSingleton<ICartero, CarteroDeConsola>();
        }

        return services;
    }
}
