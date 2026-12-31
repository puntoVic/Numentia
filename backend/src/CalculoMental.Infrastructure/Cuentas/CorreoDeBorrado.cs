namespace CalculoMental.Infrastructure.Cuentas;

/// <summary>El aviso a quien lleva casi un año sin usar su cuenta. Sin enlaces, como el del código: así no se puede imitar para engañar a nadie.</summary>
internal static class CorreoDeBorrado
{
    private const string Volver = "Para conservarla, abre Numentia, toca «Padres» y entra con este mismo correo.";
    private const string NoVolver = "Si ya no la quieres, no tienes que hacer nada. Lo que haya en tus dispositivos no se borra.";

    // A mano: el servidor no lleva los idiomas instalados, y saldría en inglés.
    private static readonly string[] Meses =
        ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

    public static string Asunto(DateOnly dia) => $"Tu cuenta de Numentia se borrará el {Escrito(dia)}";

    public static string Texto(DateOnly dia) =>
        $"""
        {QuePasa(dia)}

        {Volver}

        {NoVolver}
        """;

    public static string Html(DateOnly dia) =>
        $"""
        <!doctype html>
        <html lang="es"><body style="margin:0;padding:24px;font:17px/1.5 system-ui,sans-serif;color:#23264a;background:#ffffff">
        <p style="margin:0">{QuePasa(dia)}</p>
        <p style="margin:16px 0;font-weight:700">{Volver}</p>
        <p style="margin:0;color:#5b5f86">{NoVolver}</p>
        </body></html>
        """;

    private static string QuePasa(DateOnly dia) =>
        $"Hace mucho que nadie usa tu cuenta de Numentia, los juegos de cálculo mental. Si no entras antes del {Escrito(dia)}, borraremos de "
        + "nuestro servidor tu correo y el progreso que guardaste.";

    private static string Escrito(DateOnly dia) => $"{dia.Day} de {Meses[dia.Month - 1]} de {dia.Year}";
}
