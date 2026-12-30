namespace CalculoMental.Domain.Cuentas;

public enum ResultadoCodigo
{
    Correcto,
    Equivocado,

    /// <summary>Ya no quedan intentos: ni siquiera vale el bueno.</summary>
    Agotado,

    /// <summary>Pasó su tiempo, ya se usó o se pidió desde otro dispositivo. No se distingue a propósito.</summary>
    Caducado,
}

/// <param name="Peticion">Lo que sabe solo el dispositivo que lo pidió. Sin ello, otro no puede gastar los intentos.</param>
/// <param name="Huella">El código no se guarda, solo con qué compararlo.</param>
public sealed record CodigoPendiente(string Peticion, string Huella, DateTimeOffset CaducaEn, int IntentosQueQuedan);

/// <summary>
/// Los códigos que se han pedido para un correo, tenga cuenta o no. Es inmutable: cada paso da un estado nuevo, que hay que
/// guardar <b>antes</b> de contestar. Si no, muchos intentos a la vez contarían como uno.
/// </summary>
/// <param name="Pedidos">Cuándo se pidieron los del último día.</param>
/// <param name="Pendientes">
/// Cada uno vale en el dispositivo que lo pidió hasta que caduca. Si el nuevo anulara el anterior, bastaría con saber el correo de
/// alguien para dejarle sin el suyo. No da más intentos para adivinar: son los mismos por cada código que se manda.
/// </param>
public sealed record AccesoPorCorreo(IReadOnlyList<DateTimeOffset> Pedidos, IReadOnlyList<CodigoPendiente> Pendientes)
{
    public const int Intentos = 5;
    public const int MaximoPorHora = 3;
    public const int MaximoPorDia = 10;

    public static readonly TimeSpan Vigencia = TimeSpan.FromMinutes(10);

    /// <summary>Lo que hay que recordar para contar los del día.</summary>
    public static readonly TimeSpan Memoria = TimeSpan.FromDays(1);

    public static AccesoPorCorreo Nuevo { get; } = new([], []);

    /// <summary>Cuánto falta para poder pedir otro; nulo si ya se puede. Sin límite, serviría para llenar el correo de alguien.</summary>
    public TimeSpan? EsperaParaPedir(DateTimeOffset ahora)
    {
        var espera = new[] { Espera(MaximoPorHora, TimeSpan.FromHours(1)), Espera(MaximoPorDia, Memoria) }.Max();
        return espera > TimeSpan.Zero ? espera : null;

        // Hasta que el más antiguo de los que llenan el cupo sale de la ventana.
        TimeSpan Espera(int maximo, TimeSpan ventana) =>
            Pedidos.Count < maximo ? TimeSpan.Zero : Pedidos.Order().ElementAt(Pedidos.Count - maximo) + ventana - ahora;
    }

    public AccesoPorCorreo Pedir(string peticion, string huella, DateTimeOffset ahora) =>
        EsperaParaPedir(ahora) is not null
            ? throw new InvalidOperationException("Hay que mirar antes si se puede pedir.")
            : new(
                [.. Pedidos.Where(p => ahora - p < Memoria), ahora],
                [.. Pendientes.Where(p => ahora < p.CaducaEn), new(peticion, huella, ahora + Vigencia, Intentos)]);

    /// <summary>Ese no llegó a salir: ni cuenta ni vale. Los demás se quedan como estaban.</summary>
    public AccesoPorCorreo Retirar(string peticion)
    {
        if (Buscar(peticion) is not { } retirado)
        {
            return this;
        }

        var pedidos = Pedidos.ToList();
        pedidos.Remove(retirado.CaducaEn - Vigencia);
        return new(pedidos, Sin(retirado));
    }

    /// <summary>Los que le quedan a un código; cero si no está.</summary>
    public int IntentosQueQuedan(string peticion) => Buscar(peticion)?.IntentosQueQuedan ?? 0;

    public (ResultadoCodigo Resultado, AccesoPorCorreo Despues) Comprobar(string peticion, string huella, DateTimeOffset ahora)
    {
        if (Buscar(peticion) is not { } pendiente || ahora >= pendiente.CaducaEn)
        {
            return (ResultadoCodigo.Caducado, this);
        }

        if (pendiente.IntentosQueQuedan == 0)
        {
            return (ResultadoCodigo.Agotado, this);
        }

        // Quien entra ha demostrado que el correo es suyo: puede entrar en otro dispositivo sin esperar, también si ya había pedido su código.
        if (Huellas.Iguales(pendiente.Huella, huella))
        {
            return (ResultadoCodigo.Correcto, new([], Sin(pendiente)));
        }

        var quedan = pendiente.IntentosQueQuedan - 1;
        return (
            quedan == 0 ? ResultadoCodigo.Agotado : ResultadoCodigo.Equivocado,
            this with { Pendientes = [.. Sin(pendiente), pendiente with { IntentosQueQuedan = quedan }] });
    }

    private CodigoPendiente? Buscar(string peticion) => Pendientes.FirstOrDefault(p => p.Peticion == peticion);

    private List<CodigoPendiente> Sin(CodigoPendiente uno) => [.. Pendientes.Where(p => p != uno)];
}
