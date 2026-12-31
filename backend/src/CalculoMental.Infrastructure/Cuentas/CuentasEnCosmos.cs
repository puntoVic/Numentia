using System.Globalization;
using System.Net;
using System.Text.Json.Serialization;
using CalculoMental.Application.Cuentas;
using CalculoMental.Domain.Cuentas;
using Microsoft.Azure.Cosmos;

namespace CalculoMental.Infrastructure.Cuentas;

/// <summary>
/// Todo lo de una familia está en su partición: leerlo es barato, y se puede borrar entero de una vez.
/// Los códigos y las sesiones llevan <c>ttl</c>, así que Cosmos DB los borra solo cuando caducan.
/// </summary>
public sealed class CuentasEnCosmos(Container cuentas) : ICuentasRepositorio, ICuentasSinUsar
{
    private const string IdAcceso = "acceso";
    private const string IdCuenta = "cuenta";
    private const string PrefijoSesion = "sesion:";
    private const string PrefijoNino = "nino:";

    /// <summary>No es de ninguna familia: el nombre de las suyas son 32 cifras hexadecimales.</summary>
    private const string ParticionDeTodos = "todos";

    /// <summary>Lo más que admite Cosmos DB en una operación conjunta.</summary>
    private const int MaximoPorTanda = 100;

    public async Task<ConVersion<AccesoPorCorreo>?> LeerAccesoAsync(string familia, CancellationToken cancelacion) =>
        await LeerAsync<DocAcceso>(familia, IdAcceso, cancelacion) is { } r ? new(r.Resource.AAcceso(), r.ETag) : null;

    public Task<bool> GuardarAccesoAsync(string familia, AccesoPorCorreo acceso, string? version, CancellationToken cancelacion) =>
        GuardarSiNoHaCambiadoAsync(
            DocAcceso.Desde(familia, acceso), familia, IdAcceso, version, cancelacion);

    public async Task<bool> ContarCorreoAsync(DateOnly dia, int tope, CancellationToken cancelacion)
    {
        var id = IdDelDia(dia);
        while (true)
        {
            var hay = await LeerAsync<DocCorreos>(ParticionDeTodos, id, cancelacion);
            var enviados = hay?.Resource.Enviados ?? 0;
            if (enviados >= tope)
            {
                return false;
            }

            var otro = new DocCorreos(id, ParticionDeTodos, enviados + 1, Segundos(TimeSpan.FromDays(2)));
            if (await GuardarSiNoHaCambiadoAsync(otro, ParticionDeTodos, id, hay?.ETag, cancelacion))
            {
                return true;
            }
        }
    }

    public async Task DescontarCorreoAsync(DateOnly dia, CancellationToken cancelacion)
    {
        var id = IdDelDia(dia);
        while (await LeerAsync<DocCorreos>(ParticionDeTodos, id, cancelacion) is { Resource.Enviados: > 0 } hay)
        {
            var uno = hay.Resource with { Enviados = hay.Resource.Enviados - 1 };
            if (await GuardarSiNoHaCambiadoAsync(uno, ParticionDeTodos, id, hay.ETag, cancelacion))
            {
                return;
            }
        }
    }

    public async Task<Cuenta?> LeerCuentaAsync(string familia, CancellationToken cancelacion) =>
        (await LeerAsync<DocCuenta>(familia, IdCuenta, cancelacion))?.Resource.ACuenta();

    public async Task<IReadOnlyList<SesionDeCuenta>> LeerSesionesAsync(string familia, CancellationToken cancelacion)
    {
        var consulta = new QueryDefinition("SELECT * FROM c WHERE STARTSWITH(c.id, @prefijo)").WithParameter("@prefijo", PrefijoSesion);
        return [.. (await BuscarAsync<DocSesion>(familia, consulta, cancelacion)).Select(d => d.ASesion())];
    }

    public async Task<SesionDeCuenta?> LeerSesionAsync(string familia, string id, CancellationToken cancelacion) =>
        (await LeerAsync<DocSesion>(familia, PrefijoSesion + id, cancelacion))?.Resource.ASesion();

    public async Task AbrirSesionAsync(Cuenta cuenta, SesionDeCuenta sesion, CancellationToken cancelacion)
    {
        using var respuesta = await cuentas.CreateTransactionalBatch(new PartitionKey(cuenta.Familia))
            .UpsertItem(DocCuenta.Desde(cuenta))
            .CreateItem(DocSesion.Desde(cuenta.Familia, sesion))
            .ExecuteAsync(cancelacion);
        Exigir(respuesta);
    }

    public async Task RenovarAsync(string familia, string sesion, DateTimeOffset ahora, CancellationToken cancelacion)
    {
        // Cambiar un documento que ya no existe falla, y con él todo: lo borrado se queda borrado.
        PatchOperation[] vista = [PatchOperation.Set("/vistaEn", ahora)];
        using var respuesta = await cuentas.CreateTransactionalBatch(new PartitionKey(familia))
            .PatchItem(IdCuenta, vista)
            .PatchItem(PrefijoSesion + sesion, vista)
            .ExecuteAsync(cancelacion);
        if (respuesta.StatusCode != HttpStatusCode.NotFound)
        {
            Exigir(respuesta);
        }
    }

    public async Task CerrarSesionAsync(string familia, string id, CancellationToken cancelacion)
    {
        // Las que acaban en «Stream» no lanzan una excepción cuando no está, que aquí es lo de menos.
        using var respuesta = await cuentas.DeleteItemStreamAsync(PrefijoSesion + id, new PartitionKey(familia), cancellationToken: cancelacion);
        if (respuesta.StatusCode != HttpStatusCode.NotFound)
        {
            respuesta.EnsureSuccessStatusCode();
        }
    }

    public async Task<IReadOnlyList<ResumenDeNino>> LeerNinosAsync(string familia, CancellationToken cancelacion)
    {
        var consulta = new QueryDefinition("SELECT c.id, c.version, c.guardadoEn, c.quitado FROM c WHERE STARTSWITH(c.id, @prefijo)")
            .WithParameter("@prefijo", PrefijoNino);
        return [.. (await BuscarAsync<ResumenDeNino>(familia, consulta, cancelacion)).Select(n => n with { Id = n.Id[PrefijoNino.Length..] })];
    }

    public async Task<NinoGuardado?> LeerNinoAsync(string familia, string id, CancellationToken cancelacion) =>
        (await LeerAsync<DocNino>(familia, PrefijoNino + id, cancelacion))?.Resource.ANino();

    public async Task<bool> GuardarNinoAsync(string familia, NinoGuardado nino, CancellationToken cancelacion)
    {
        var doc = DocNino.Desde(familia, nino);
        var hay = await LeerAsync<DocNino>(familia, doc.Id, cancelacion);
        if ((hay?.Resource.Version ?? 0) != nino.Version - 1)
        {
            return false;
        }

        // Leer la cuenta es la condición: si la han borrado, falla, y con ella todo.
        var tanda = cuentas.CreateTransactionalBatch(new PartitionKey(familia)).ReadItem(IdCuenta);
        tanda = hay is null
            ? tanda.CreateItem(doc)
            : tanda.ReplaceItem(doc.Id, doc, new TransactionalBatchItemRequestOptions { IfMatchEtag = hay.ETag });

        using var respuesta = await tanda.ExecuteAsync(cancelacion);
        if (respuesta.StatusCode is HttpStatusCode.Conflict or HttpStatusCode.PreconditionFailed or HttpStatusCode.NotFound)
        {
            return false; // Otro dispositivo se ha adelantado, o la cuenta ya no está.
        }

        Exigir(respuesta);
        return true;
    }

    public Task BorrarFamiliaAsync(string familia, CancellationToken cancelacion) => BorrarAsync(familia, version: null, cancelacion);

    public Task<bool> EmpezarLimpiezaAsync(DateOnly dia, CancellationToken cancelacion)
    {
        var doc = new DocLimpieza($"limpieza:{IdDelDia(dia)}", ParticionDeTodos, Segundos(TimeSpan.FromDays(2)));
        return GuardarSiNoHaCambiadoAsync(doc, ParticionDeTodos, doc.Id, version: null, cancelacion);
    }

    public async Task<IReadOnlyList<ConVersion<Cuenta>>> BuscarSinUsarAsync(DateTimeOffset desde, CancellationToken cancelacion)
    {
        var consulta = new QueryDefinition("SELECT c.familia FROM c WHERE c.id = @id AND c.vistaEn <= @desde")
            .WithParameter("@id", IdCuenta)
            .WithParameter("@desde", desde);
        var encontradas = new List<ConVersion<Cuenta>>();
        foreach (var una in await BuscarAsync<SoloFamilia>(familia: null, consulta, cancelacion))
        {
            // Cada una se lee aparte: la versión tiene que ser la de lo que se mira para decidir.
            if (await LeerAsync<DocCuenta>(una.Familia, IdCuenta, cancelacion) is { } hay && hay.Resource.VistaEn <= desde)
            {
                encontradas.Add(new(hay.Resource.ACuenta(), hay.ETag));
            }
        }

        return encontradas;
    }

    public Task<bool> GuardarSiNadieHaVueltoAsync(Cuenta cuenta, string version, CancellationToken cancelacion)
    {
        ArgumentNullException.ThrowIfNull(version); // Sin ella la crearía, y puede que la acaben de borrar.
        return GuardarSiNoHaCambiadoAsync(DocCuenta.Desde(cuenta), cuenta.Familia, IdCuenta, version, cancelacion);
    }

    public Task<bool> BorrarSiNadieHaVueltoAsync(string familia, string version, CancellationToken cancelacion)
    {
        ArgumentNullException.ThrowIfNull(version);
        return BorrarAsync(familia, version, cancelacion);
    }

    /// <param name="version">La de la cuenta; nula para borrarla esté como esté.</param>
    private async Task<bool> BorrarAsync(string familia, string? version, CancellationToken cancelacion)
    {
        // Hasta que no quede nada: mientras se borra puede caducar algo, y entonces esa tanda no borra ninguno.
        while (await BuscarAsync<SoloId>(familia, new QueryDefinition("SELECT c.id FROM c"), cancelacion) is { Count: > 0 } quedan)
        {
            if (version is not null && quedan.All(doc => doc.Id != IdCuenta))
            {
                return false; // La ha borrado su dueño. Lo que quede, como un código recién pedido, no es de la que se miró.
            }

            // Caben todos en una tanda: hay tope de niños y de sesiones. Así se borra todo o nada.
            var tanda = cuentas.CreateTransactionalBatch(new PartitionKey(familia));
            foreach (var doc in quedan.Take(MaximoPorTanda))
            {
                tanda.DeleteItem(doc.Id, doc.Id == IdCuenta && version is not null ? new() { IfMatchEtag = version } : null);
            }

            using var respuesta = await tanda.ExecuteAsync(cancelacion);
            if (respuesta.StatusCode == HttpStatusCode.PreconditionFailed)
            {
                return false;
            }

            if (respuesta.StatusCode != HttpStatusCode.NotFound)
            {
                Exigir(respuesta);
                if (version is not null)
                {
                    return true;
                }
            }
        }

        return version is null;
    }

    private async Task<ItemResponse<T>?> LeerAsync<T>(string particion, string id, CancellationToken cancelacion)
    {
        try
        {
            return await cuentas.ReadItemAsync<T>(id, new PartitionKey(particion), cancellationToken: cancelacion);
        }
        catch (CosmosException e) when (e.StatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }
    }

    private async Task<bool> GuardarSiNoHaCambiadoAsync<T>(T doc, string particion, string id, string? version, CancellationToken cancelacion)
    {
        try
        {
            _ = version is null
                ? await cuentas.CreateItemAsync(doc, new PartitionKey(particion), cancellationToken: cancelacion)
                : await cuentas.ReplaceItemAsync(doc, id, new PartitionKey(particion), new ItemRequestOptions { IfMatchEtag = version }, cancelacion);
            return true;
        }
        catch (CosmosException e) when (e.StatusCode is HttpStatusCode.Conflict or HttpStatusCode.PreconditionFailed or HttpStatusCode.NotFound)
        {
            return false; // Lo creó otro, lo cambió otro o ha caducado.
        }
    }

    /// <param name="familia">Nula para buscar entre todas, que solo lo hace la limpieza.</param>
    private async Task<List<T>> BuscarAsync<T>(string? familia, QueryDefinition consulta, CancellationToken cancelacion)
    {
        var opciones = new QueryRequestOptions { PartitionKey = familia is null ? null : new PartitionKey(familia) };
        using var paginas = cuentas.GetItemQueryIterator<T>(consulta, requestOptions: opciones);
        var todos = new List<T>();
        while (paginas.HasMoreResults)
        {
            todos.AddRange(await paginas.ReadNextAsync(cancelacion));
        }

        return todos;
    }

    private static void Exigir(TransactionalBatchResponse respuesta)
    {
        if (!respuesta.IsSuccessStatusCode)
        {
            throw new CosmosException(respuesta.ErrorMessage, respuesta.StatusCode, 0, respuesta.ActivityId, respuesta.RequestCharge);
        }
    }

    private static string IdDelDia(DateOnly dia) => dia.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static int Segundos(TimeSpan tiempo) => (int)tiempo.TotalSeconds;

    // Los documentos. Van aparte del dominio: cambiar el nombre de algo allí no puede dejar ilegible lo guardado.

    private sealed record SoloId(string Id);

    private sealed record SoloFamilia(string Familia);

    /// <summary>Que la limpieza de ese día ya está hecha, o haciéndose.</summary>
    private sealed record DocLimpieza(string Id, string Familia, int Ttl);

    private sealed record DocAcceso(string Id, string Familia, IReadOnlyList<DateTimeOffset> Pedidos, IReadOnlyList<DocCodigo> Pendientes, int Ttl)
    {
        public static DocAcceso Desde(string familia, AccesoPorCorreo a) => new(
            IdAcceso,
            familia,
            a.Pedidos,
            [.. a.Pendientes.Select(p => new DocCodigo(p.Peticion, p.Huella, p.CaducaEn, p.IntentosQueQuedan))],
            Segundos(AccesoPorCorreo.Memoria));

        public AccesoPorCorreo AAcceso() =>
            new(Pedidos, [.. Pendientes.Select(p => new CodigoPendiente(p.Peticion, p.Huella, p.CaducaEn, p.IntentosQueQuedan))]);
    }

    private sealed record DocCodigo(string Peticion, string Huella, DateTimeOffset CaducaEn, int IntentosQueQuedan);

    private sealed record DocCorreos(string Id, string Familia, int Enviados, int Ttl);

    private sealed record DocCuenta(
        string Id, string Familia, string Correo, DateTimeOffset CreadaEn, DateTimeOffset VistaEn, DocPermiso Permiso, DateTimeOffset? AvisadaEn)
    {
        public static DocCuenta Desde(Cuenta c) =>
            new(IdCuenta, c.Familia, c.Correo.Valor, c.CreadaEn, c.VistaEn, new(c.Permiso.Version, c.Permiso.AceptadoEn), c.AvisadaEn);

        public Cuenta ACuenta() => new(new Correo(Correo), CreadaEn, VistaEn, new(Permiso.Version, Permiso.AceptadoEn), AvisadaEn);
    }

    private sealed record DocPermiso(int Version, DateTimeOffset AceptadoEn);

    private sealed record DocSesion(
        string Id,
        string Familia,
        string Huella,
        [property: JsonConverter(typeof(JsonStringEnumConverter<TipoDispositivo>))] TipoDispositivo Dispositivo,
        DateTimeOffset AbiertaEn,
        DateTimeOffset VistaEn,
        int Ttl)
    {
        public static DocSesion Desde(string familia, SesionDeCuenta s) =>
            new(PrefijoSesion + s.Id, familia, s.Huella, s.Dispositivo, s.AbiertaEn, s.VistaEn, Segundos(SesionDeCuenta.Duracion));

        public SesionDeCuenta ASesion() => new(Id[PrefijoSesion.Length..], Huella, Dispositivo, AbiertaEn, VistaEn);
    }
    /// <param name="Ttl">Solo caduca la marca de los quitados.</param>
    private sealed record DocNino(
        string Id,
        string Familia,
        int Version,
        DateTimeOffset GuardadoEn,
        bool Quitado,
        string? Dibujo,
        IReadOnlyDictionary<string, string>? Datos,
        int Ttl)
    {
        private const int NoCaduca = -1;

        public static DocNino Desde(string familia, NinoGuardado n) => new(
            PrefijoNino + n.Id,
            familia,
            n.Version,
            n.GuardadoEn,
            Quitado: n.Progreso is null,
            n.Progreso?.Dibujo,
            n.Progreso?.Datos,
            n.Progreso is null ? Segundos(NinoGuardado.MemoriaDeQuitado) : NoCaduca);

        public NinoGuardado ANino() =>
            new(Id[PrefijoNino.Length..], Version, GuardadoEn, Quitado ? null : new Progreso(Dibujo!, Datos!));
    }
}
