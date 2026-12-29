using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using CalculoMental.Domain.Comun;

namespace CalculoMental.Domain.Cuentas;

/// <summary>El correo de un adulto, sin espacios y en minúsculas: así dos formas de escribirlo son la misma cuenta.</summary>
public sealed partial record Correo
{
    public const int LongitudMaxima = 254;

    public Correo(string valor)
    {
        ArgumentNullException.ThrowIfNull(valor);

        Valor = valor.Trim().ToLowerInvariant();
        if (Valor.Length > LongitudMaxima || !Formato().IsMatch(Valor))
        {
            throw new ExcepcionDeDominio("Ese correo no está completo o tiene algo que no puede llevar.");
        }
    }

    public string Valor { get; }

    /// <summary>
    /// Con qué se separa en la base de datos lo de cada familia. Sale del correo, así que no puede haber dos cuentas con el
    /// mismo, y lo que solo necesita saber de quién es no tiene que llevarlo escrito.
    /// </summary>
    public string Familia => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes($"numentia:{Valor}")).AsSpan(0, 16));

    public override string ToString() => Valor;

    // Solo un destinatario, y nada que un servidor de correo pueda leer como otra cosa: ni comas, ni comillas, ni saltos de línea.
    [GeneratedRegex(@"^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@(?:[a-z0-9-]{1,63}\.)+[a-z0-9-]{2,63}\z", RegexOptions.CultureInvariant)]
    private static partial Regex Formato();
}
